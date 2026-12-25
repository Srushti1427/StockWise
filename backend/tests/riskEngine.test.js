import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import request from 'supertest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import app from '../src/app.js';
import { ROLES } from '../src/constants/roles.js';
import Product from '../src/models/Product.js';
import Batch from '../src/models/Batch.js';
import Sale from '../src/models/Sale.js';
import { BATCH_STATUSES } from '../src/constants/inventory.js';

let mongoServer;
const PASSWORD = 'StockWise@2026!';

function daysOffset(days) {
  return new Date(Date.now() + days * 24 * 60 * 60 * 1000);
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

describe('Phase 5: StockWise Intelligence & Expiry Risk Engine', () => {
  let managerCookies;
  let managerId;

  it('setup: registers business manager', async () => {
    const res = await request(app).post('/api/auth/register').send({
      fullName: 'Risk Analyst',
      email: 'risk@stockwise.test',
      password: PASSWORD,
      organizationName: 'EcoGrocer',
      role: ROLES.BUSINESS_MANAGER,
    });
    assert.equal(res.status, 201);
    managerCookies = res.headers['set-cookie'];
    managerId = res.body.data.user._id;
  });

  it('1. Handles zero sales & new product (NO_SALES_HISTORY, full surplus)', async () => {
    const prod = await Product.create({
      name: 'New Artisan Cheese',
      sku: 'CHE-001',
      category: 'Dairy',
      unit: 'units',
      owner: managerId,
    });

    await Batch.create({
      product: prod._id,
      owner: managerId,
      batchNumber: 'BCH-ZERO-SALES',
      initialQuantity: 20,
      currentQuantity: 20,
      purchasePrice: 5,
      sellingPrice: 9,
      manufacturingDate: daysOffset(-2),
      expiryDate: daysOffset(5),
      status: BATCH_STATUSES.ACTIVE,
    });

    const res = await request(app)
      .get('/api/analytics/risk?lookbackDays=10')
      .set('Cookie', managerCookies);

    assert.equal(res.status, 200);
    const batch = res.body.data.batches.find((b) => b.batchNumber === 'BCH-ZERO-SALES');
    assert.ok(batch);
    assert.equal(batch.velocityStatus, 'NO_SALES_HISTORY');
    assert.equal(batch.forecastConfidence, 'LOW');
    assert.equal(batch.averageDailySales, 0);
    assert.equal(batch.potentialSurplus, 20);
    assert.equal(batch.estimatedFinancialExposure, 100);
    assert.equal(batch.riskLevel, 'HIGH');
  });

  it('2. Handles high sales velocity (LOW risk, 0 surplus) vs low sales velocity near expiry (HIGH risk)', async () => {
    // High velocity product: 100 units sold over 10 days = 10/day
    const fastProd = await Product.create({
      name: 'Fast Milk',
      sku: 'MLK-FAST',
      category: 'Dairy',
      unit: 'liters',
      owner: managerId,
      createdAt: daysOffset(-20),
    });

    const fastBatch = await Batch.create({
      product: fastProd._id,
      owner: managerId,
      batchNumber: 'BCH-FAST',
      initialQuantity: 40,
      currentQuantity: 40,
      purchasePrice: 2,
      sellingPrice: 4,
      manufacturingDate: daysOffset(-2),
      expiryDate: daysOffset(5), // Expected demand = 10 * 5 = 50 >= 40
      status: BATCH_STATUSES.ACTIVE,
    });

    await Sale.create([
      {
        owner: managerId,
        product: fastProd._id,
        recordedBy: managerId,
        quantitySold: 50,
        unitSalePrice: 4,
        totalAmount: 200,
        saleDate: daysOffset(-4),
        allocations: [{ batch: fastBatch._id, batchNumber: 'BCH-FAST', quantity: 50, expiryDate: fastBatch.expiryDate }],
      },
      {
        owner: managerId,
        product: fastProd._id,
        recordedBy: managerId,
        quantitySold: 50,
        unitSalePrice: 4,
        totalAmount: 200,
        saleDate: daysOffset(-1),
        allocations: [{ batch: fastBatch._id, batchNumber: 'BCH-FAST', quantity: 50, expiryDate: fastBatch.expiryDate }],
      },
    ]);

    // Low velocity product near expiry: 10 units sold over 10 days = 1/day
    const slowProd = await Product.create({
      name: 'Slow Juice',
      sku: 'JUC-SLOW',
      category: 'Beverages',
      unit: 'units',
      owner: managerId,
      createdAt: daysOffset(-20),
    });

    const slowBatch = await Batch.create({
      product: slowProd._id,
      owner: managerId,
      batchNumber: 'BCH-SLOW',
      initialQuantity: 50,
      currentQuantity: 50,
      purchasePrice: 3,
      sellingPrice: 6,
      manufacturingDate: daysOffset(-10),
      expiryDate: daysOffset(4), // Expected demand = 1 * 4 = 4; surplus = 46
      status: BATCH_STATUSES.ACTIVE,
    });

    await Sale.create({
      owner: managerId,
      product: slowProd._id,
      recordedBy: managerId,
      quantitySold: 10,
      unitSalePrice: 6,
      totalAmount: 60,
      saleDate: daysOffset(-2),
      allocations: [{ batch: slowBatch._id, batchNumber: 'BCH-SLOW', quantity: 10, expiryDate: slowBatch.expiryDate }],
    });

    const res = await request(app)
      .get('/api/analytics/risk?lookbackDays=10')
      .set('Cookie', managerCookies);

    assert.equal(res.status, 200);
    const fastAnalysis = res.body.data.batches.find((b) => b.batchNumber === 'BCH-FAST');
    const slowAnalysis = res.body.data.batches.find((b) => b.batchNumber === 'BCH-SLOW');

    assert.equal(fastAnalysis.averageDailySales, 10);
    assert.equal(fastAnalysis.potentialSurplus, 0);
    assert.equal(fastAnalysis.riskLevel, 'LOW');

    assert.equal(slowAnalysis.velocityStatus, 'LIMITED_HISTORY');
    assert.equal(slowAnalysis.averageDailySales, 1);
    assert.equal(slowAnalysis.potentialSurplus, 46);
    assert.equal(slowAnalysis.estimatedFinancialExposure, 138);
    assert.equal(slowAnalysis.riskLevel, 'HIGH');
  });

  it('3. Allocates demand across multiple batches of the same product without double counting', async () => {
    // 100 units sold over 10 days = 10/day
    const multiProd = await Product.create({
      name: 'Multi-Batch Yogurt',
      sku: 'YOG-MULTI',
      category: 'Dairy',
      unit: 'units',
      owner: managerId,
      createdAt: daysOffset(-30),
    });

    // Batch 1: 30 units, 5 days left -> 5-day demand = 50 -> absorbs 30, surplus = 0
    const b1 = await Batch.create({
      product: multiProd._id,
      owner: managerId,
      batchNumber: 'BCH-M1',
      initialQuantity: 30,
      currentQuantity: 30,
      purchasePrice: 2,
      sellingPrice: 4,
      manufacturingDate: daysOffset(-5),
      expiryDate: daysOffset(5),
      status: BATCH_STATUSES.ACTIVE,
    });

    // Batch 2: 40 units, 6 days left -> 6-day cumulative demand = 60, minus 30 absorbed by B1 = 30 allocated -> surplus = 10!
    await Batch.create({
      product: multiProd._id,
      owner: managerId,
      batchNumber: 'BCH-M2',
      initialQuantity: 40,
      currentQuantity: 40,
      purchasePrice: 2,
      sellingPrice: 4,
      manufacturingDate: daysOffset(-2),
      expiryDate: daysOffset(6),
      status: BATCH_STATUSES.ACTIVE,
    });

    await Sale.create([
      {
        owner: managerId,
        product: multiProd._id,
        recordedBy: managerId,
        quantitySold: 60,
        unitSalePrice: 4,
        totalAmount: 240,
        saleDate: daysOffset(-5),
        allocations: [{ batch: b1._id, batchNumber: 'BCH-M1', quantity: 60, expiryDate: b1.expiryDate }],
      },
      {
        owner: managerId,
        product: multiProd._id,
        recordedBy: managerId,
        quantitySold: 40,
        unitSalePrice: 4,
        totalAmount: 160,
        saleDate: daysOffset(-1),
        allocations: [{ batch: b1._id, batchNumber: 'BCH-M1', quantity: 40, expiryDate: b1.expiryDate }],
      },
    ]);

    const res = await request(app)
      .get('/api/analytics/risk?lookbackDays=10')
      .set('Cookie', managerCookies);

    assert.equal(res.status, 200);
    const m1 = res.body.data.batches.find((b) => b.batchNumber === 'BCH-M1');
    const m2 = res.body.data.batches.find((b) => b.batchNumber === 'BCH-M2');

    assert.equal(m1.expectedAllocatedDemand, 50);
    assert.equal(m1.potentialSurplus, 0);

    // Crucial non-double-counting check: M2 gets 30 (60 - 30), NOT 60!
    assert.equal(m2.expectedAllocatedDemand, 30);
    assert.equal(m2.potentialSurplus, 10);
    assert.equal(m2.estimatedFinancialExposure, 20);
  });

  it('4. Classifies expired batches separately, records realizedExpiredLoss, and blocks sale/donation recommendations', async () => {
    const expProd = await Product.create({
      name: 'Expired Salad',
      sku: 'SAL-EXP',
      category: 'Produce',
      unit: 'packs',
      owner: managerId,
    });

    await Batch.create({
      product: expProd._id,
      owner: managerId,
      batchNumber: 'BCH-EXP-1',
      initialQuantity: 10,
      currentQuantity: 10,
      purchasePrice: 4,
      sellingPrice: 7,
      manufacturingDate: daysOffset(-10),
      expiryDate: daysOffset(-1),
      status: BATCH_STATUSES.EXPIRED,
    });

    const [exposureRes, recRes] = await Promise.all([
      request(app).get('/api/analytics/exposure').set('Cookie', managerCookies),
      request(app).get('/api/recommendations').set('Cookie', managerCookies),
    ]);

    assert.equal(exposureRes.status, 200);
    assert.equal(exposureRes.body.data.summary.countsByRisk.EXPIRED, 1);
    assert.equal(exposureRes.body.data.summary.realizedExpiredLoss, 40);

    const expRec = recRes.body.data.items.find((r) => r.batchNumber === 'BCH-EXP-1');
    assert.ok(expRec);
    assert.equal(expRec.actionType, 'QUARANTINE_OR_DISPOSE');
    assert.equal(expRec.blockedFromRedistribution, true);
  });
});
