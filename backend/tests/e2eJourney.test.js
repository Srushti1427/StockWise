import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import request from 'supertest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import app from '../src/app.js';
import { ROLES } from '../src/constants/roles.js';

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

describe('Phase 8: Complete 16-Step End-to-End Journey & Error Handling', () => {
  it('executes the complete 16-step StockWise lifecycle from registration to analytics update', async () => {
    // 1. Register a business manager
    const regMgr = await request(app).post('/api/auth/register').send({
      fullName: 'E2E Manager',
      email: 'e2e-mgr@stockwise.test',
      password: PASSWORD,
      organizationName: 'E2E Fresh Market',
      role: ROLES.BUSINESS_MANAGER,
      address: { city: 'Seattle', state: 'WA' },
    });
    assert.equal(regMgr.status, 201);

    // 2. Log in
    const loginMgr = await request(app).post('/api/auth/login').send({
      email: 'e2e-mgr@stockwise.test',
      password: PASSWORD,
    });
    assert.equal(loginMgr.status, 200);
    const mgrCookies = loginMgr.headers['set-cookie'];

    // 3. Add a product
    const prodRes = await request(app)
      .post('/api/products')
      .set('Cookie', mgrCookies)
      .send({
        name: 'Cold-Pressed Juice 500ml',
        sku: 'E2E-JUC-500',
        category: 'Beverages',
        unit: 'units',
      });
    assert.equal(prodRes.status, 201);
    const productId = prodRes.body.data.product._id;

    // 4. Add multiple batches with different expiry dates
    const b1Res = await request(app)
      .post('/api/batches')
      .set('Cookie', mgrCookies)
      .send({
        productId,
        batchNumber: 'E2E-B1',
        initialQuantity: 20,
        purchasePrice: 2,
        sellingPrice: 5,
        manufacturingDate: daysOffset(-10),
        expiryDate: daysOffset(4),
      });
    assert.equal(b1Res.status, 201);

    const b2Res = await request(app)
      .post('/api/batches')
      .set('Cookie', mgrCookies)
      .send({
        productId,
        batchNumber: 'E2E-B2',
        initialQuantity: 40,
        purchasePrice: 2,
        sellingPrice: 5,
        manufacturingDate: daysOffset(-2),
        expiryDate: daysOffset(20),
      });
    assert.equal(b2Res.status, 201);
    const b2Id = b2Res.body.data.batch._id;

    // 5 & 6. Record sales and verify FEFO stock allocation
    const saleRes = await request(app)
      .post('/api/sales')
      .set('Cookie', mgrCookies)
      .send({
        productId,
        quantitySold: 25,
        salePrice: 5,
        saleDate: new Date().toISOString(),
      });
    assert.equal(saleRes.status, 201);
    assert.equal(saleRes.body.data.sale.allocations[0].batchNumber, 'E2E-B1');
    assert.equal(saleRes.body.data.sale.allocations[0].quantity, 20);
    assert.equal(saleRes.body.data.sale.allocations[1].batchNumber, 'E2E-B2');
    assert.equal(saleRes.body.data.sale.allocations[1].quantity, 5);

    // 7 & 8. Open risk analysis and verify demand estimates
    const riskRes = await request(app)
      .get('/api/analytics/risk?lookbackDays=10')
      .set('Cookie', mgrCookies);
    assert.equal(riskRes.status, 200);
    const b2Risk = riskRes.body.data.batches.find((b) => b.batchNumber === 'E2E-B2');
    assert.ok(b2Risk);
    assert.equal(b2Risk.availableQuantity, 35);
    assert.equal(b2Risk.averageDailySales, 2.5);

    // 9. View recommendations
    const recRes = await request(app)
      .get('/api/recommendations')
      .set('Cookie', mgrCookies);
    assert.equal(recRes.status, 200);
    assert.ok(recRes.body.data.items.length >= 1);

    // 10. Create a surplus listing from E2E-B2
    const listRes = await request(app)
      .post('/api/marketplace/listings')
      .set('Cookie', mgrCookies)
      .send({
        productId,
        batchId: b2Id,
        availableQuantity: 15,
        listingType: 'SALE',
        pricePerUnit: 3,
        pickupInfo: 'Seattle Dock 2',
        closingDate: daysOffset(10),
      });
    assert.equal(listRes.status, 201);
    const listingId = listRes.body.data.listing._id;

    // 11. Register & log in as another eligible user (RECEIVING_BUSINESS)
    const regRecv = await request(app).post('/api/auth/register').send({
      fullName: 'E2E Receiver',
      email: 'e2e-recv@stockwise.test',
      password: PASSWORD,
      organizationName: 'E2E Partner Co-op',
      role: ROLES.RECEIVING_BUSINESS,
    });
    assert.equal(regRecv.status, 201);
    const recvCookies = regRecv.headers['set-cookie'];

    // 12. Request surplus stock
    const reqRes = await request(app)
      .post('/api/transfers')
      .set('Cookie', recvCookies)
      .send({ listingId, requestedQuantity: 15 });
    assert.equal(reqRes.status, 201);
    const transferId = reqRes.body.data.transfer._id;

    // 13. Approve the request
    const appRes = await request(app)
      .patch(`/api/transfers/${transferId}/approve`)
      .set('Cookie', mgrCookies);
    assert.equal(appRes.status, 200);

    // 14. Complete the transfer (dual handover confirmation)
    await request(app)
      .patch(`/api/transfers/${transferId}/confirm-handover`)
      .set('Cookie', mgrCookies);
    const compRes = await request(app)
      .patch(`/api/transfers/${transferId}/confirm-handover`)
      .set('Cookie', recvCookies);
    assert.equal(compRes.status, 200);
    assert.equal(compRes.body.data.transfer.status, 'COMPLETED');

    // 15. Verify stock deduction (35 - 15 = 20 left on E2E-B2)
    const batchCheck = await request(app)
      .get(`/api/batches/${b2Id}`)
      .set('Cookie', mgrCookies);
    assert.equal(batchCheck.status, 200);
    assert.equal(batchCheck.body.data.batch.currentQuantity, 20);

    // 16. Verify analytics update
    const dashRes = await request(app)
      .get('/api/analytics/dashboard?range=30d')
      .set('Cookie', mgrCookies);
    assert.equal(dashRes.status, 200);
    assert.equal(dashRes.body.data.metrics.completedTransfers, 1);
    assert.equal(dashRes.body.data.metrics.stockValueRecovered, 45);
    assert.equal(dashRes.body.data.metrics.totalAvailableUnits, 20);

    // Validation & error-handling spot checks (missing resource, invalid ID, missing fields)
    const notFoundProd = await request(app)
      .get(`/api/products/${new mongoose.Types.ObjectId()}`)
      .set('Cookie', mgrCookies);
    assert.equal(notFoundProd.status, 404);

    const badIdProd = await request(app)
      .get('/api/products/not-a-valid-id')
      .set('Cookie', mgrCookies);
    assert.equal(badIdProd.status, 400);

    const missingFieldsRes = await request(app)
      .post('/api/products')
      .set('Cookie', mgrCookies)
      .send({});
    assert.equal(missingFieldsRes.status, 400);
  });
});
