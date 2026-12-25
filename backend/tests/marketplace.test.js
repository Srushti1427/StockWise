import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import request from 'supertest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import app from '../src/app.js';
import { ROLES } from '../src/constants/roles.js';
import Batch from '../src/models/Batch.js';
import SurplusListing from '../src/models/SurplusListing.js';
import StockMovement from '../src/models/StockMovement.js';

let mongoServer;
const PASSWORD = 'StockWise@2026!';

function daysOffset(days) {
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

describe('Phase 6: Surplus Marketplace & Transfer Workflow', () => {
  let sellerCookies;
  let otherSellerCookies;
  let receiverCookies;
  let recoveryCookies;
  let productId;
  let activeBatchId;
  let expiredBatchId;
  let saleListingId;
  let donationListingId;

  it('setup: registers seller, other seller, receiving business, and recovery org', async () => {
    const [s1, s2, r1, r2] = await Promise.all([
      request(app).post('/api/auth/register').send({
        fullName: 'Seller One',
        email: 'seller1@market.test',
        password: PASSWORD,
        organizationName: 'GreenMart',
        role: ROLES.BUSINESS_MANAGER,
        address: { city: 'Austin', state: 'TX' },
      }),
      request(app).post('/api/auth/register').send({
        fullName: 'Seller Two',
        email: 'seller2@market.test',
        password: PASSWORD,
        organizationName: 'BlueMart',
        role: ROLES.BUSINESS_MANAGER,
      }),
      request(app).post('/api/auth/register').send({
        fullName: 'Receiver Biz',
        email: 'receiver@market.test',
        password: PASSWORD,
        organizationName: 'ValueMart Co-op',
        role: ROLES.RECEIVING_BUSINESS,
      }),
      request(app).post('/api/auth/register').send({
        fullName: 'Food Rescue',
        email: 'rescue@market.test',
        password: PASSWORD,
        organizationName: 'City Food Rescue',
        role: ROLES.RECOVERY_ORGANIZATION,
      }),
    ]);

    sellerCookies = s1.headers['set-cookie'];
    otherSellerCookies = s2.headers['set-cookie'];
    receiverCookies = r1.headers['set-cookie'];
    recoveryCookies = r2.headers['set-cookie'];

    const prodRes = await request(app)
      .post('/api/products')
      .set('Cookie', sellerCookies)
      .send({
        name: 'Organic Yogurt 500g',
        sku: 'MKT-YOG-1',
        category: 'Dairy',
        unit: 'units',
      });
    productId = prodRes.body.data.product._id;

    const batchRes = await request(app)
      .post('/api/batches')
      .set('Cookie', sellerCookies)
      .send({
        productId,
        batchNumber: 'BCH-MKT-1',
        initialQuantity: 50,
        purchasePrice: 2,
        sellingPrice: 5,
        manufacturingDate: daysOffset(-5),
        expiryDate: daysOffset(10),
      });
    activeBatchId = batchRes.body.data.batch._id;

    const expRes = await request(app)
      .post('/api/batches')
      .set('Cookie', sellerCookies)
      .send({
        productId,
        batchNumber: 'BCH-MKT-EXP',
        initialQuantity: 20,
        purchasePrice: 2,
        sellingPrice: 5,
        manufacturingDate: daysOffset(-20),
        expiryDate: daysOffset(-1),
      });
    expiredBatchId = expRes.body.data.batch._id;
  });

  it('1. Rejects expired batches and invalid listing quantities', async () => {
    const expListingRes = await request(app)
      .post('/api/marketplace/listings')
      .set('Cookie', sellerCookies)
      .send({
        productId,
        batchId: expiredBatchId,
        availableQuantity: 10,
        listingType: 'SALE',
        pricePerUnit: 2.5,
        pickupInfo: 'Dock A',
        closingDate: daysOffset(2),
      });
    assert.equal(expListingRes.status, 400);

    const overQtyRes = await request(app)
      .post('/api/marketplace/listings')
      .set('Cookie', sellerCookies)
      .send({
        productId,
        batchId: activeBatchId,
        availableQuantity: 100, // Batch only has 50
        listingType: 'SALE',
        pricePerUnit: 2.5,
        pickupInfo: 'Dock A',
        closingDate: daysOffset(5),
      });
    assert.equal(overQtyRes.status, 400);
  });

  it('2. Creates SALE and DONATION listings (enforcing food safety for donations) and browses marketplace', async () => {
    const saleRes = await request(app)
      .post('/api/marketplace/listings')
      .set('Cookie', sellerCookies)
      .send({
        productId,
        batchId: activeBatchId,
        availableQuantity: 30,
        listingType: 'SALE',
        pricePerUnit: 2.5,
        pickupInfo: 'Dock A, 9am-4pm',
        closingDate: daysOffset(7),
      });
    assert.equal(saleRes.status, 201);
    saleListingId = saleRes.body.data.listing._id;

    // Donation without foodSafetyConfirmed fails
    const unsafeDonRes = await request(app)
      .post('/api/marketplace/listings')
      .set('Cookie', sellerCookies)
      .send({
        productId,
        batchId: activeBatchId,
        availableQuantity: 20,
        listingType: 'DONATION',
        pickupInfo: 'Dock A',
        closingDate: daysOffset(7),
        foodSafetyConfirmed: false,
      });
    assert.equal(unsafeDonRes.status, 400);

    const donRes = await request(app)
      .post('/api/marketplace/listings')
      .set('Cookie', sellerCookies)
      .send({
        productId,
        batchId: activeBatchId,
        availableQuantity: 20,
        listingType: 'DONATION',
        pickupInfo: 'Dock A',
        closingDate: daysOffset(7),
        foodSafetyConfirmed: true,
      });
    assert.equal(donRes.status, 201);
    donationListingId = donRes.body.data.listing._id;

    const browseRes = await request(app)
      .get('/api/marketplace/listings?location=Austin')
      .set('Cookie', receiverCookies);
    assert.equal(browseRes.status, 200);
    assert.equal(browseRes.body.data.items.length, 2);
  });

  it('3. Enforces role eligibility and insufficient quantity on transfer requests', async () => {
    // Receiving business cannot request DONATION
    const wrongRoleRes = await request(app)
      .post('/api/transfers')
      .set('Cookie', receiverCookies)
      .send({ listingId: donationListingId, requestedQuantity: 5 });
    assert.equal(wrongRoleRes.status, 403);

    // Recovery org cannot request SALE
    const wrongRoleRes2 = await request(app)
      .post('/api/transfers')
      .set('Cookie', recoveryCookies)
      .send({ listingId: saleListingId, requestedQuantity: 5 });
    assert.equal(wrongRoleRes2.status, 403);

    // Insufficient quantity rejected
    const overReqRes = await request(app)
      .post('/api/transfers')
      .set('Cookie', receiverCookies)
      .send({ listingId: saleListingId, requestedQuantity: 50 });
    assert.equal(overReqRes.status, 400);
  });

  it('4. Handles multiple simultaneous requests without overbooking and supports seller rejection', async () => {
    // Two simultaneous requests for 20 units each on a 30-unit listing
    const [req1, req2, req3] = await Promise.all([
      request(app)
        .post('/api/transfers')
        .set('Cookie', receiverCookies)
        .send({ listingId: saleListingId, requestedQuantity: 20 }),
      request(app)
        .post('/api/transfers')
        .set('Cookie', receiverCookies)
        .send({ listingId: saleListingId, requestedQuantity: 20 }),
      request(app)
        .post('/api/transfers')
        .set('Cookie', receiverCookies)
        .send({ listingId: saleListingId, requestedQuantity: 10 }),
    ]);

    assert.equal(req1.status, 201);
    assert.equal(req2.status, 201);
    assert.equal(req3.status, 201);

    const t1Id = req1.body.data.transfer._id;
    const t2Id = req2.body.data.transfer._id;
    const t3Id = req3.body.data.transfer._id;

    // Cross-business restriction: otherSeller cannot approve t1
    const crossApprove = await request(app)
      .patch(`/api/transfers/${t1Id}/approve`)
      .set('Cookie', otherSellerCookies);
    assert.equal(crossApprove.status, 404);

    // Approve t1 (20 units) -> succeeds, 10 available left
    const approve1 = await request(app)
      .patch(`/api/transfers/${t1Id}/approve`)
      .set('Cookie', sellerCookies);
    assert.equal(approve1.status, 200);

    // Approve t2 (20 units) -> must fail with 409 Conflict (only 10 available)
    const approve2 = await request(app)
      .patch(`/api/transfers/${t2Id}/approve`)
      .set('Cookie', sellerCookies);
    assert.equal(approve2.status, 409);

    // Seller rejects t2
    const reject2 = await request(app)
      .patch(`/api/transfers/${t2Id}/reject`)
      .set('Cookie', sellerCookies)
      .send({ reason: 'Insufficient remaining stock' });
    assert.equal(reject2.status, 200);
    assert.equal(reject2.body.data.transfer.status, 'REJECTED');

    // Approve t3 (10 units) -> succeeds, 0 available, 30 reserved
    const approve3 = await request(app)
      .patch(`/api/transfers/${t3Id}/approve`)
      .set('Cookie', sellerCookies);
    assert.equal(approve3.status, 200);

    // Complete t1 via dual handover confirmation
    const hSeller1 = await request(app)
      .patch(`/api/transfers/${t1Id}/confirm-handover`)
      .set('Cookie', sellerCookies);
    assert.equal(hSeller1.status, 200);
    assert.equal(hSeller1.body.data.transfer.status, 'APPROVED');

    const hRecv1 = await request(app)
      .patch(`/api/transfers/${t1Id}/confirm-handover`)
      .set('Cookie', receiverCookies);
    assert.equal(hRecv1.status, 200);
    assert.equal(hRecv1.body.data.transfer.status, 'COMPLETED');

    // Verify batch inventory deducted by 20 (50 -> 30) and StockMovement logged
    const updatedBatch = await Batch.findById(activeBatchId);
    assert.equal(updatedBatch.currentQuantity, 30);

    const listingAfter = await SurplusListing.findById(saleListingId);
    assert.equal(listingAfter.availableQuantity, 0);
    assert.equal(listingAfter.reservedQuantity, 10);

    const transferMove = await StockMovement.findOne({
      referenceId: t1Id,
      type: 'TRANSFER_OUT',
    });
    assert.ok(transferMove);
    assert.equal(transferMove.quantity, 20);
    assert.equal(transferMove.balanceAfter, 30);
  });
});
