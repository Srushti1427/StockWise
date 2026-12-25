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

describe('Phase 7: Analytics & Reporting', () => {
  let managerCookies;
  let otherManagerCookies;
  let receiverCookies;
  let productId;
  let batchId;

  it('setup: registers users, creates product & batch', async () => {
    const [m1, m2, r1] = await Promise.all([
      request(app).post('/api/auth/register').send({
        fullName: 'Analytics Manager',
        email: 'mgr@analytics.test',
        password: PASSWORD,
        organizationName: 'Analytics Mart',
        role: ROLES.BUSINESS_MANAGER,
      }),
      request(app).post('/api/auth/register').send({
        fullName: 'Other Manager',
        email: 'other@analytics.test',
        password: PASSWORD,
        organizationName: 'Isolated Mart',
        role: ROLES.BUSINESS_MANAGER,
      }),
      request(app).post('/api/auth/register').send({
        fullName: 'Partner Receiver',
        email: 'recv@analytics.test',
        password: PASSWORD,
        organizationName: 'Partner Co-op',
        role: ROLES.RECEIVING_BUSINESS,
      }),
    ]);

    managerCookies = m1.headers['set-cookie'];
    otherManagerCookies = m2.headers['set-cookie'];
    receiverCookies = r1.headers['set-cookie'];

    const prodRes = await request(app)
      .post('/api/products')
      .set('Cookie', managerCookies)
      .send({
        name: 'Organic Oats 1kg',
        sku: 'OAT-1KG',
        category: 'Pantry',
        unit: 'units',
      });
    productId = prodRes.body.data.product._id;

    const batchRes = await request(app)
      .post('/api/batches')
      .set('Cookie', managerCookies)
      .send({
        productId,
        batchNumber: 'BCH-ANL-1',
        initialQuantity: 40,
        purchasePrice: 3,
        sellingPrice: 6,
        manufacturingDate: daysOffset(-2),
        expiryDate: daysOffset(20),
      });
    batchId = batchRes.body.data.batch._id;
  });

  it('1. Computes initial database metrics and enforces cross-business isolation', async () => {
    const dashRes = await request(app)
      .get('/api/analytics/dashboard?range=30d')
      .set('Cookie', managerCookies);

    assert.equal(dashRes.status, 200);
    assert.equal(dashRes.body.data.metrics.totalActiveProducts, 1);
    assert.equal(dashRes.body.data.metrics.totalAvailableUnits, 40);
    assert.equal(dashRes.body.data.metrics.totalInventoryValue, 120);

    // Other business sees 0 products & 0 inventory value
    const otherRes = await request(app)
      .get('/api/analytics/dashboard?range=30d')
      .set('Cookie', otherManagerCookies);
    assert.equal(otherRes.status, 200);
    assert.equal(otherRes.body.data.metrics.totalActiveProducts, 0);
    assert.equal(otherRes.body.data.metrics.totalInventoryValue, 0);

    // Receiving business cannot access manager-only reports endpoint
    const recvReportRes = await request(app)
      .get('/api/analytics/reports')
      .set('Cookie', receiverCookies);
    assert.equal(recvReportRes.status, 403);
  });

  it('2. Updates stock totals and salesTrend chart after recording sales, and responds to date filters', async () => {
    // Sale 1: 15 days ago (visible in 30d, NOT in 7d)
    const oldSale = await request(app)
      .post('/api/sales')
      .set('Cookie', managerCookies)
      .send({
        productId,
        quantitySold: 5,
        salePrice: 6,
        saleDate: daysOffset(-15),
      });
    assert.equal(oldSale.status, 201);

    // Sale 2: today (visible in both 7d and 30d)
    const recentSale = await request(app)
      .post('/api/sales')
      .set('Cookie', managerCookies)
      .send({
        productId,
        quantitySold: 5,
        salePrice: 6,
        saleDate: new Date().toISOString(),
      });
    assert.equal(recentSale.status, 201);

    const res30d = await request(app)
      .get('/api/analytics/reports?range=30d')
      .set('Cookie', managerCookies);
    assert.equal(res30d.status, 200);
    assert.equal(res30d.body.data.metrics.totalAvailableUnits, 30);
    assert.equal(res30d.body.data.metrics.unitsSold, 10);
    assert.equal(res30d.body.data.metrics.salesRevenue, 60);
    assert.equal(res30d.body.data.charts.salesTrend.length, 2);

    const res7d = await request(app)
      .get('/api/analytics/reports?range=7d')
      .set('Cookie', managerCookies);
    assert.equal(res7d.status, 200);
    assert.equal(res7d.body.data.metrics.unitsSold, 5);
    assert.equal(res7d.body.data.charts.salesTrend.length, 1);
  });

  it('3. Updates completedTransfers and stockValueRecovered after completing a marketplace transfer', async () => {
    const listingRes = await request(app)
      .post('/api/marketplace/listings')
      .set('Cookie', managerCookies)
      .send({
        productId,
        batchId,
        availableQuantity: 10,
        listingType: 'SALE',
        pricePerUnit: 4,
        pickupInfo: 'Dock 1',
        closingDate: daysOffset(5),
      });
    assert.equal(listingRes.status, 201);

    const reqRes = await request(app)
      .post('/api/transfers')
      .set('Cookie', receiverCookies)
      .send({ listingId: listingRes.body.data.listing._id, requestedQuantity: 10 });
    assert.equal(reqRes.status, 201);
    const transferId = reqRes.body.data.transfer._id;

    await request(app)
      .patch(`/api/transfers/${transferId}/approve`)
      .set('Cookie', managerCookies);
    await request(app)
      .patch(`/api/transfers/${transferId}/confirm-handover`)
      .set('Cookie', managerCookies);
    await request(app)
      .patch(`/api/transfers/${transferId}/confirm-handover`)
      .set('Cookie', receiverCookies);

    const afterRes = await request(app)
      .get('/api/analytics/dashboard?range=30d')
      .set('Cookie', managerCookies);

    assert.equal(afterRes.status, 200);
    assert.equal(afterRes.body.data.metrics.completedTransfers, 1);
    assert.equal(afterRes.body.data.metrics.stockValueRecovered, 40);
    assert.equal(afterRes.body.data.metrics.totalAvailableUnits, 20);
  });
});
