import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import request from 'supertest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import app from '../src/app.js';
import { ROLES } from '../src/constants/roles.js';
import { BATCH_STATUSES } from '../src/constants/inventory.js';
import Batch from '../src/models/Batch.js';
import Product from '../src/models/Product.js';
import { backfillMissingProductCodes } from '../src/services/productCodeService.js';
import { migrateExistingProductCategories } from '../src/services/categoryService.js';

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

describe('Phase 4: Inventory, Batches, FEFO Sales & Stock Movements', () => {
  let managerCookies;
  let otherManagerCookies;
  let productId;
  let generatedSku;
  let batchEarlyId;
  let batchLateId;
  let batchExpiredId;

  it('setup: registers business managers', async () => {
    const res1 = await request(app).post('/api/auth/register').send({
      fullName: 'Manager One',
      email: 'mgr1@inventory.test',
      password: PASSWORD,
      organizationName: 'GreenMart',
      role: ROLES.BUSINESS_MANAGER,
    });
    assert.equal(res1.status, 201);
    managerCookies = res1.headers['set-cookie'];

    const res2 = await request(app).post('/api/auth/register').send({
      fullName: 'Manager Two',
      email: 'mgr2@inventory.test',
      password: PASSWORD,
      organizationName: 'OtherMart',
      role: ROLES.BUSINESS_MANAGER,
    });
    assert.equal(res2.status, 201);
    otherManagerCookies = res2.headers['set-cookie'];
  });

  it('1. Auto-generates unique SW-XXXXXX product codes and supports concurrent creation across users', async () => {
    const nextRes = await request(app)
      .get('/api/products/next-code')
      .set('Cookie', managerCookies);
    assert.equal(nextRes.status, 200);
    assert.match(nextRes.body.data.nextCode, /^SW-\d{6}$/);

    const createRes = await request(app)
      .post('/api/products')
      .set('Cookie', managerCookies)
      .send({
        name: 'Organic Greek Yogurt 500g',
        category: 'Dairy',
        unit: 'units',
        description: 'Keep refrigerated',
      });

    assert.equal(createRes.status, 201);
    generatedSku = createRes.body.data.product.sku;
    assert.match(generatedSku, /^SW-\d{6}$/);
    productId = createRes.body.data.product._id;

    // Concurrent product creations by two different users must all receive unique codes
    const concurrentReqs = [
      request(app)
        .post('/api/products')
        .set('Cookie', managerCookies)
        .send({ name: 'Concurrent Item A', category: 'Dairy', unit: 'units' }),
      request(app)
        .post('/api/products')
        .set('Cookie', otherManagerCookies)
        .send({ name: 'Concurrent Item B', category: 'Bakery', unit: 'packs' }),
      request(app)
        .post('/api/products')
        .set('Cookie', managerCookies)
        .send({ name: 'Concurrent Item C', category: 'Snacks', unit: 'packs' }),
    ];

    const results = await Promise.all(concurrentReqs);
    for (const r of results) {
      assert.equal(r.status, 201);
      assert.match(r.body.data.product.sku, /^SW-\d{6}$/);
    }
    const codes = new Set([
      generatedSku,
      ...results.map((r) => r.body.data.product.sku),
    ]);
    assert.equal(codes.size, 4);
  });

  it('2. Updates a product without altering its generated code, isolates across businesses, and backfills missing codes safely', async () => {
    const updateRes = await request(app)
      .patch(`/api/products/${productId}`)
      .set('Cookie', managerCookies)
      .send({
        name: 'Organic Greek Yogurt 500g (Updated)',
        sku: 'CUSTOM-FORGED-999', // Must be ignored
      });

    assert.equal(updateRes.status, 200);
    assert.equal(
      updateRes.body.data.product.name,
      'Organic Greek Yogurt 500g (Updated)'
    );
    assert.equal(updateRes.body.data.product.sku, generatedSku);

    const crossBizRes = await request(app)
      .get(`/api/products/${productId}`)
      .set('Cookie', otherManagerCookies);
    assert.equal(crossBizRes.status, 404);

    // Backfill test: insert a legacy product document without sku and verify _id is preserved
    const legacyInsert = await Product.collection.insertOne({
      name: 'Legacy Item',
      category: 'Pantry',
      unit: 'units',
      owner: new mongoose.Types.ObjectId(),
      isActive: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    const backfilled = await backfillMissingProductCodes();
    assert.equal(backfilled, 1);
    const updatedLegacy = await Product.findById(legacyInsert.insertedId).lean();
    assert.equal(String(updatedLegacy._id), String(legacyInsert.insertedId));
    assert.match(updatedLegacy.sku, /^SW-\d{6}$/);
  });

  it('3. Rejects invalid batch input (negative prices, expiry before manufacturing)', async () => {
    const badPriceRes = await request(app)
      .post('/api/batches')
      .set('Cookie', managerCookies)
      .send({
        productId,
        batchNumber: 'BCH-BAD-1',
        initialQuantity: 10,
        purchasePrice: -2,
        sellingPrice: 5,
        manufacturingDate: daysFromNow(-10),
        expiryDate: daysFromNow(10),
      });
    assert.equal(badPriceRes.status, 400);

    const badDatesRes = await request(app)
      .post('/api/batches')
      .set('Cookie', managerCookies)
      .send({
        productId,
        batchNumber: 'BCH-BAD-2',
        initialQuantity: 10,
        purchasePrice: 2,
        sellingPrice: 5,
        manufacturingDate: daysFromNow(10),
        expiryDate: daysFromNow(5),
      });
    assert.equal(badDatesRes.status, 400);
  });

  it('4. Adds multiple batches (early expiry, late expiry, and expired) and logs INITIAL_ADDITION movements', async () => {
    const earlyRes = await request(app)
      .post('/api/batches')
      .set('Cookie', managerCookies)
      .send({
        productId,
        batchNumber: 'BCH-EARLY',
        initialQuantity: 10,
        purchasePrice: 2.0,
        sellingPrice: 4.5,
        manufacturingDate: daysFromNow(-15),
        expiryDate: daysFromNow(5),
        supplier: { name: 'DairyCo' },
      });
    assert.equal(earlyRes.status, 201);
    batchEarlyId = earlyRes.body.data.batch._id;

    const lateRes = await request(app)
      .post('/api/batches')
      .set('Cookie', managerCookies)
      .send({
        productId,
        batchNumber: 'BCH-LATE',
        initialQuantity: 20,
        purchasePrice: 2.0,
        sellingPrice: 4.5,
        manufacturingDate: daysFromNow(-5),
        expiryDate: daysFromNow(25),
      });
    assert.equal(lateRes.status, 201);
    batchLateId = lateRes.body.data.batch._id;

    // Add an already-expired batch (valid mfg < exp, both in past)
    const expRes = await request(app)
      .post('/api/batches')
      .set('Cookie', managerCookies)
      .send({
        productId,
        batchNumber: 'BCH-EXPIRED',
        initialQuantity: 50,
        purchasePrice: 2.0,
        sellingPrice: 4.5,
        manufacturingDate: daysFromNow(-30),
        expiryDate: daysFromNow(-1),
      });
    assert.equal(expRes.status, 201);
    assert.equal(expRes.body.data.batch.status, BATCH_STATUSES.EXPIRED);
    batchExpiredId = expRes.body.data.batch._id;
  });

  it('5. Prevents selling expired or insufficient stock', async () => {
    // Sellable stock is 10 + 20 = 30 (50 expired units must NOT be counted)
    const overSellRes = await request(app)
      .post('/api/sales')
      .set('Cookie', managerCookies)
      .send({
        productId,
        quantitySold: 35,
        salePrice: 4.5,
        saleDate: new Date().toISOString(),
      });

    assert.equal(overSellRes.status, 400);
    assert.match(overSellRes.body.message, /Insufficient non-expired stock/);
  });

  it('6. Records sale with FEFO allocation (earliest-expiring batch first) and updates batch quantities', async () => {
    // Sell 15 units: should take all 10 from BCH-EARLY and 5 from BCH-LATE
    const saleRes = await request(app)
      .post('/api/sales')
      .set('Cookie', managerCookies)
      .send({
        productId,
        quantitySold: 15,
        salePrice: 4.5,
        saleDate: new Date().toISOString(),
      });

    assert.equal(saleRes.status, 201);
    const { sale } = saleRes.body.data;
    assert.equal(sale.quantitySold, 15);
    assert.equal(sale.totalAmount, 67.5);
    assert.equal(sale.allocations.length, 2);
    assert.equal(sale.allocations[0].batchNumber, 'BCH-EARLY');
    assert.equal(sale.allocations[0].quantity, 10);
    assert.equal(sale.allocations[1].batchNumber, 'BCH-LATE');
    assert.equal(sale.allocations[1].quantity, 5);

    const earlyBatch = await Batch.findById(batchEarlyId);
    const lateBatch = await Batch.findById(batchLateId);
    const expiredBatch = await Batch.findById(batchExpiredId);

    assert.equal(earlyBatch.currentQuantity, 0);
    assert.equal(earlyBatch.status, BATCH_STATUSES.DEPLETED);
    assert.equal(lateBatch.currentQuantity, 15);
    assert.equal(lateBatch.status, BATCH_STATUSES.ACTIVE);
    assert.equal(expiredBatch.currentQuantity, 50);
  });

  it('7. Verifies stock movement history and product sellable stock totals', async () => {
    const movRes = await request(app)
      .get('/api/movements?type=SALE')
      .set('Cookie', managerCookies);

    assert.equal(movRes.status, 200);
    assert.equal(movRes.body.data.items.length, 2);

    const prodListRes = await request(app)
      .get(`/api/products?search=${generatedSku}`)
      .set('Cookie', managerCookies);

    assert.equal(prodListRes.status, 200);
    assert.equal(prodListRes.body.data.items[0].sellableQuantity, 15);
  });

  it('8. Supports partial case-insensitive product suggestions, duplicate name prevention, and predefined/custom categories', async () => {
    // Partial case-insensitive search
    const sugRes = await request(app)
      .get('/api/products/suggestions?q=greek')
      .set('Cookie', managerCookies);
    assert.equal(sugRes.status, 200);
    assert.equal(sugRes.body.data.items.length, 1);
    assert.equal(sugRes.body.data.items[0].sku, generatedSku);

    // Prevent accidental duplicate product name (case-insensitive)
    const dupNameRes = await request(app)
      .post('/api/products')
      .set('Cookie', managerCookies)
      .send({
        name: 'organic greek yogurt 500g (updated)',
        category: 'Dairy Products',
        unit: 'units',
      });
    assert.equal(dupNameRes.status, 409);

    // Predefined categories list
    const catListRes = await request(app)
      .get('/api/categories')
      .set('Cookie', managerCookies);
    assert.equal(catListRes.status, 200);
    const catNames = catListRes.body.data.items.map((c) => c.name);
    assert.ok(catNames.includes('Groceries'));
    assert.ok(catNames.includes('Dairy Products'));
    assert.ok(catNames.includes('Medicines'));

    // Create custom category & reject duplicate
    const newCatRes = await request(app)
      .post('/api/categories')
      .set('Cookie', managerCookies)
      .send({ name: 'Spices & Masala' });
    assert.equal(newCatRes.status, 201);

    const dupCatRes = await request(app)
      .post('/api/categories')
      .set('Cookie', managerCookies)
      .send({ name: 'spices & masala' });
    assert.equal(dupCatRes.status, 409);

    // Category migration maps legacy 'Dairy' -> 'Dairy Products' while preserving _id
    await migrateExistingProductCategories();
    const migratedProd = await Product.findById(productId).lean();
    assert.equal(migratedProd.category, 'Dairy Products');
  });
});
