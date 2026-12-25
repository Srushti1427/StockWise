import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import request from 'supertest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import app from '../src/app.js';
import { ROLES } from '../src/constants/roles.js';
import Batch from '../src/models/Batch.js';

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

describe('POS Billing System & Atomic Inventory Integration', () => {
  let managerCookies;
  let otherManagerCookies;
  let product1Id;
  let product2Id;
  let batch1EarlyId;
  let batch1LateId;
  let createdInvoiceId;

  it('setup: registers business managers, products, and FEFO batches', async () => {
    const res1 = await request(app).post('/api/auth/register').send({
      fullName: 'POS Shop Owner',
      email: 'pos1@shop.test',
      password: PASSWORD,
      organizationName: 'Bharat Kirana Store',
      role: ROLES.BUSINESS_MANAGER,
    });
    assert.equal(res1.status, 201);
    managerCookies = res1.headers['set-cookie'];

    const res2 = await request(app).post('/api/auth/register').send({
      fullName: 'Other Shop Owner',
      email: 'pos2@shop.test',
      password: PASSWORD,
      organizationName: 'Other Store',
      role: ROLES.BUSINESS_MANAGER,
    });
    assert.equal(res2.status, 201);
    otherManagerCookies = res2.headers['set-cookie'];

    const p1 = await request(app)
      .post('/api/products')
      .set('Cookie', managerCookies)
      .send({
        name: 'Toor Dal 1kg',
        category: 'Groceries',
        unit: 'pack',
      });
    assert.equal(p1.status, 201);
    product1Id = p1.body.data.product._id;

    const p2 = await request(app)
      .post('/api/products')
      .set('Cookie', managerCookies)
      .send({
        name: 'Amul Butter 500g',
        category: 'Dairy Products',
        unit: 'pack',
      });
    assert.equal(p2.status, 201);
    product2Id = p2.body.data.product._id;

    const b1Early = await request(app)
      .post('/api/batches')
      .set('Cookie', managerCookies)
      .send({
        productId: product1Id,
        batchNumber: 'DAL-EARLY',
        initialQuantity: 5,
        purchasePrice: 120,
        sellingPrice: 150,
        manufacturingDate: daysFromNow(-20),
        expiryDate: daysFromNow(10),
      });
    assert.equal(b1Early.status, 201);
    batch1EarlyId = b1Early.body.data.batch._id;

    const b1Late = await request(app)
      .post('/api/batches')
      .set('Cookie', managerCookies)
      .send({
        productId: product1Id,
        batchNumber: 'DAL-LATE',
        initialQuantity: 10,
        purchasePrice: 125,
        sellingPrice: 160,
        manufacturingDate: daysFromNow(-5),
        expiryDate: daysFromNow(60),
      });
    assert.equal(b1Late.status, 201);
    batch1LateId = b1Late.body.data.batch._id;

    const b2 = await request(app)
      .post('/api/batches')
      .set('Cookie', managerCookies)
      .send({
        productId: product2Id,
        batchNumber: 'BUTTER-01',
        initialQuantity: 8,
        purchasePrice: 240,
        sellingPrice: 280,
        manufacturingDate: daysFromNow(-5),
        expiryDate: daysFromNow(30),
      });
    assert.equal(b2.status, 201);
  });

  it('1. Searches POS products with live FEFO stock and selling price', async () => {
    const res = await request(app)
      .get('/api/pos/products?q=Toor')
      .set('Cookie', managerCookies);

    assert.equal(res.status, 200);
    assert.equal(res.body.data.products.length, 1);
    assert.equal(res.body.data.products[0].availableStock, 15);
    assert.equal(res.body.data.products[0].sellingPrice, 150);
  });

  it('2. Rejects insufficient stock and underpaid cash without deducting inventory', async () => {
    const overStockRes = await request(app)
      .post('/api/pos/bills')
      .set('Cookie', managerCookies)
      .send({
        items: [{ productId: product1Id, quantity: 20 }],
        paymentMethod: 'CASH',
        amountReceived: 5000,
      });
    assert.equal(overStockRes.status, 400);

    const lowCashRes = await request(app)
      .post('/api/pos/bills')
      .set('Cookie', managerCookies)
      .send({
        items: [{ productId: product1Id, quantity: 2 }],
        paymentMethod: 'CASH',
        amountReceived: 100,
      });
    assert.equal(lowCashRes.status, 400);

    const earlyAfter = await Batch.findById(batch1EarlyId).lean();
    assert.equal(earlyAfter.currentQuantity, 5);
  });

  it('3. Completes multi-item POS bill, calculates discount/tax/change, deducts FEFO stock, and prevents duplicate deduction on retry', async () => {
    const key = 'pos-retry-key-001';
    const payload = {
      items: [
        { productId: product1Id, quantity: 7 }, // 5 from DAL-EARLY + 2 from DAL-LATE
        { productId: product2Id, quantity: 2 },
      ],
      customer: { name: 'Ramesh Patil', mobile: '9876543210' },
      discountType: 'AMOUNT',
      discountValue: 10,
      taxRate: 5,
      paymentMethod: 'CASH',
      amountReceived: 2000,
      idempotencyKey: key,
    };

    const res = await request(app)
      .post('/api/pos/bills')
      .set('Cookie', managerCookies)
      .send(payload);

    assert.equal(res.status, 201);
    const inv = res.body.data.invoice;
    createdInvoiceId = inv._id;

    // Subtotal = (7 * 150) + (2 * 280) = 1050 + 560 = 1610
    // Discount = 10 => Taxable = 1600
    // Tax 5% = 80 => Total = 1680
    // Change = 2000 - 1680 = 320
    assert.equal(inv.invoiceNumber, 'INV-000001');
    assert.equal(inv.currency, 'INR');
    assert.equal(inv.subtotal, 1610);
    assert.equal(inv.discountAmount, 10);
    assert.equal(inv.taxAmount, 80);
    assert.equal(inv.totalAmount, 1680);
    assert.equal(inv.changeAmount, 320);

    // Retry with same idempotencyKey must NOT deduct stock again
    const retryRes = await request(app)
      .post('/api/pos/bills')
      .set('Cookie', managerCookies)
      .send(payload);
    assert.equal(retryRes.status, 200);
    assert.equal(retryRes.body.data.duplicate, true);
    assert.equal(retryRes.body.data.invoice.invoiceNumber, 'INV-000001');

    const earlyBatch = await Batch.findById(batch1EarlyId).lean();
    const lateBatch = await Batch.findById(batch1LateId).lean();
    assert.equal(earlyBatch.currentQuantity, 0);
    assert.equal(earlyBatch.status, 'DEPLETED');
    assert.equal(lateBatch.currentQuantity, 8);
  });

  it('4. Lists bills, enforces ownership isolation, and computes POS stats', async () => {
    const listRes = await request(app)
      .get('/api/pos/bills?search=INV-000001')
      .set('Cookie', managerCookies);
    assert.equal(listRes.status, 200);
    assert.equal(listRes.body.data.items.length, 1);

    const otherRes = await request(app)
      .get(`/api/pos/bills/${createdInvoiceId}`)
      .set('Cookie', otherManagerCookies);
    assert.equal(otherRes.status, 404);

    const statsRes = await request(app)
      .get('/api/pos/stats')
      .set('Cookie', managerCookies);
    assert.equal(statsRes.status, 200);
    assert.equal(statsRes.body.data.totalTransactions, 1);
    assert.equal(statsRes.body.data.totalTransactionsToday, 1);
    assert.equal(statsRes.body.data.totalRevenue, 1680);
    assert.equal(statsRes.body.data.bestSellingProducts[0].totalQuantity, 7);
  });
});

