import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import request from 'supertest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import app from '../src/app.js';
import { ROLES } from '../src/constants/roles.js';

let mongoServer;
const PASSWORD = 'StockWise@2026!';

function daysFromNow(days) {
  return new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString();
}

before(async () => {
  mongoServer = await MongoMemoryServer.create();
  await mongoose.connect(mongoServer.getUri());
});

after(async () => {
  await mongoose.disconnect();
  if (mongoServer) {
    await mongoServer.stop();
  }
});

describe('Notification System: Events, Targeting, Isolation & Read State', () => {
  let sellerCookies;
  let receiverCookies;
  let productId;
  let batchId;
  let listingId;
  let transferId;

  it('setup: registers seller and receiver accounts', async () => {
    const resSeller = await request(app).post('/api/auth/register').send({
      fullName: 'Seller One',
      email: 'seller@notif.test',
      password: PASSWORD,
      organizationName: 'Seller Mart',
      role: ROLES.BUSINESS_MANAGER,
    });
    assert.equal(resSeller.status, 201);
    sellerCookies = resSeller.headers['set-cookie'];

    const resReceiver = await request(app).post('/api/auth/register').send({
      fullName: 'Receiver One',
      email: 'receiver@notif.test',
      password: PASSWORD,
      organizationName: 'Receiver Mart',
      role: ROLES.RECEIVING_BUSINESS,
    });
    assert.equal(resReceiver.status, 201);
    receiverCookies = resReceiver.headers['set-cookie'];
  });

  it('1. Generates inventory, billing, and failure notifications without duplicates', async () => {
    const prodRes = await request(app)
      .post('/api/products')
      .set('Cookie', sellerCookies)
      .send({ name: 'Basmati Rice 5kg', category: 'Groceries', unit: 'bag' });
    assert.equal(prodRes.status, 201);
    productId = prodRes.body.data.product._id;

    // Low stock (5 <= 10) and expiring soon (4 days <= 7)
    const batchRes = await request(app)
      .post('/api/batches')
      .set('Cookie', sellerCookies)
      .send({
        productId,
        batchNumber: 'RICE-LOW',
        initialQuantity: 5,
        purchasePrice: 300,
        sellingPrice: 380,
        manufacturingDate: daysFromNow(-10),
        expiryDate: daysFromNow(4),
      });
    assert.equal(batchRes.status, 201);
    batchId = batchRes.body.data.batch._id;

    // Failed POS bill (insufficient stock) -> BILLING_FAILED
    const failBill = await request(app)
      .post('/api/pos/bills')
      .set('Cookie', sellerCookies)
      .send({
        items: [{ productId, quantity: 99 }],
        paymentMethod: 'CASH',
        amountReceived: 50000,
      });
    assert.equal(failBill.status, 400);

    // Valid POS bill -> INVOICE_GENERATED
    const okBill = await request(app)
      .post('/api/pos/bills')
      .set('Cookie', sellerCookies)
      .send({
        items: [{ productId, quantity: 2 }],
        paymentMethod: 'UPI',
      });
    assert.equal(okBill.status, 201);

    // Fetch twice to verify dedupeKey prevents duplicate daily inventory alerts
    await request(app).get('/api/notifications').set('Cookie', sellerCookies);
    const listRes = await request(app)
      .get('/api/notifications?limit=50')
      .set('Cookie', sellerCookies);

    assert.equal(listRes.status, 200);
    const eventTypes = listRes.body.data.items.map((n) => n.eventType);
    assert.ok(eventTypes.includes('SYSTEM_ANNOUNCEMENT'));
    assert.ok(eventTypes.includes('PRODUCT_ADDED'));
    assert.ok(eventTypes.includes('LOW_STOCK_ALERT'));
    assert.ok(eventTypes.includes('EXPIRING_SOON_ALERT'));
    assert.ok(eventTypes.includes('BILLING_FAILED'));
    assert.ok(eventTypes.includes('INVOICE_GENERATED'));

    const lowStockCount = eventTypes.filter((e) => e === 'LOW_STOCK_ALERT').length;
    assert.equal(lowStockCount, 1);
  });

  it('2. Targets transfer notifications strictly to the relevant seller or requester', async () => {
    const listingRes = await request(app)
      .post('/api/marketplace/listings')
      .set('Cookie', sellerCookies)
      .send({
        productId,
        batchId,
        availableQuantity: 2,
        listingType: 'SALE',
        pricePerUnit: 320,
        pickupInfo: 'Shop counter',
        closingDate: daysFromNow(2),
      });
    assert.equal(listingRes.status, 201);
    listingId = listingRes.body.data.listing._id;

    const reqRes = await request(app)
      .post('/api/transfers')
      .set('Cookie', receiverCookies)
      .send({ listingId, requestedQuantity: 1 });
    assert.equal(reqRes.status, 201);
    transferId = reqRes.body.data.transfer._id;

    const approveRes = await request(app)
      .patch(`/api/transfers/${transferId}/approve`)
      .set('Cookie', sellerCookies);
    assert.equal(approveRes.status, 200);

    const dispatchRes = await request(app)
      .patch(`/api/transfers/${transferId}/confirm-handover`)
      .set('Cookie', sellerCookies);
    assert.equal(dispatchRes.status, 200);

    const receiveRes = await request(app)
      .patch(`/api/transfers/${transferId}/confirm-handover`)
      .set('Cookie', receiverCookies);
    assert.equal(receiveRes.status, 200);

    const sellerNotifs = await request(app)
      .get('/api/notifications?category=TRANSFER')
      .set('Cookie', sellerCookies);
    const sellerEvents = sellerNotifs.body.data.items.map((n) => n.eventType);
    assert.ok(sellerEvents.includes('TRANSFER_REQUEST_RECEIVED'));
    assert.ok(sellerEvents.includes('STOCK_RECEIVED'));
    assert.ok(!sellerEvents.includes('TRANSFER_APPROVED'));

    const receiverNotifs = await request(app)
      .get('/api/notifications?category=TRANSFER')
      .set('Cookie', receiverCookies);
    const receiverEvents = receiverNotifs.body.data.items.map((n) => n.eventType);
    assert.ok(receiverEvents.includes('TRANSFER_APPROVED'));
    assert.ok(receiverEvents.includes('STOCK_DISPATCHED'));
    assert.ok(receiverEvents.includes('STOCK_RECEIVED'));
    assert.ok(!receiverEvents.includes('TRANSFER_REQUEST_RECEIVED'));
  });

  it('3. Enforces ownership isolation, mark-read, mark-all-read, and delete', async () => {
    const sellerList = await request(app)
      .get('/api/notifications')
      .set('Cookie', sellerCookies);
    const firstSellerNotifId = sellerList.body.data.items[0]._id;

    // Receiver cannot mark-read or delete Seller's notification
    const crossRead = await request(app)
      .patch(`/api/notifications/${firstSellerNotifId}/read`)
      .set('Cookie', receiverCookies);
    assert.equal(crossRead.status, 404);

    const crossDel = await request(app)
      .delete(`/api/notifications/${firstSellerNotifId}`)
      .set('Cookie', receiverCookies);
    assert.equal(crossDel.status, 404);

    // Seller marks one read, then marks all read, then deletes one
    const readRes = await request(app)
      .patch(`/api/notifications/${firstSellerNotifId}/read`)
      .set('Cookie', sellerCookies);
    assert.equal(readRes.status, 200);
    assert.equal(readRes.body.data.notification.isRead, true);

    const readAllRes = await request(app)
      .patch('/api/notifications/read-all')
      .set('Cookie', sellerCookies);
    assert.equal(readAllRes.status, 200);

    const unreadRes = await request(app)
      .get('/api/notifications/unread-count')
      .set('Cookie', sellerCookies);
    assert.equal(unreadRes.body.data.unreadCount, 0);

    const delRes = await request(app)
      .delete(`/api/notifications/${firstSellerNotifId}`)
      .set('Cookie', sellerCookies);
    assert.equal(delRes.status, 200);
  });
});

