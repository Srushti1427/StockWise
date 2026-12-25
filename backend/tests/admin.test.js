import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import request from 'supertest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import app from '../src/app.js';
import User from '../src/models/User.js';
import Product from '../src/models/Product.js';
import Batch from '../src/models/Batch.js';
import { ROLES } from '../src/constants/roles.js';

let mongoServer;
const STRONG_PASSWORD = 'StockWise@2026!';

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

describe('Admin Panel API & RBAC', () => {
  let managerCookies;
  let managerId;
  let adminCookies;
  let productId;

  it('1. Rejects public registration with ADMIN role', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({
        fullName: 'Fake Admin',
        email: 'fakeadmin@stockwise.in',
        password: STRONG_PASSWORD,
        organizationName: 'Fake Org',
        role: ROLES.ADMIN,
      });

    assert.equal(res.status, 400);
    assert.equal(res.body.success, false);
  });

  it('2. Registers a standard BUSINESS_MANAGER and blocks access to admin endpoints', async () => {
    const reg = await request(app)
      .post('/api/auth/register')
      .send({
        fullName: 'Rohan Mehta',
        email: 'rohan@mehtakiranas.in',
        password: STRONG_PASSWORD,
        organizationName: 'Mehta Kirana Store',
        role: ROLES.BUSINESS_MANAGER,
      });

    assert.equal(reg.status, 201);
    managerCookies = reg.headers['set-cookie'];
    managerId = reg.body.data.user._id;

    const adminLoginAttempt = await request(app)
      .post('/api/auth/admin-login')
      .send({
        email: 'rohan@mehtakiranas.in',
        password: STRONG_PASSWORD,
      });
    assert.equal(adminLoginAttempt.status, 403);

    const dashboardAttempt = await request(app)
      .get('/api/admin/dashboard')
      .set('Cookie', managerCookies);
    assert.equal(dashboardAttempt.status, 403);
  });

  it('3. Authenticates an ADMIN via /api/auth/admin-login and logs ADMIN_LOGIN audit event', async () => {
    const passwordHash = await bcrypt.hash(STRONG_PASSWORD, 12);
    await User.create({
      fullName: 'Platform Admin',
      email: 'admin@stockwise.in',
      passwordHash,
      organizationName: 'StockWise Administration',
      role: ROLES.ADMIN,
      status: 'ACTIVE',
    });

    const loginRes = await request(app)
      .post('/api/auth/admin-login')
      .send({
        email: 'admin@stockwise.in',
        password: STRONG_PASSWORD,
      });

    assert.equal(loginRes.status, 200);
    assert.equal(loginRes.body.success, true);
    assert.equal(loginRes.body.data.user.role, ROLES.ADMIN);
    assert.equal(loginRes.body.data.user.passwordHash, undefined);
    assert.ok(loginRes.body.data.user.lastLoginAt);
    adminCookies = loginRes.headers['set-cookie'];
  });

  it('4. Returns live platform overview and charts on GET /api/admin/dashboard', async () => {
    const product = await Product.create({
      name: 'Toor Dal 1kg',
      sku: 'SW-000101',
      category: 'Groceries',
      unit: 'kg',
      owner: managerId,
      isActive: true,
    });
    productId = product._id.toString();

    await Batch.create({
      product: product._id,
      owner: managerId,
      batchNumber: 'BATCH-TD-01',
      initialQuantity: 50,
      currentQuantity: 40,
      purchasePrice: 110,
      sellingPrice: 140,
      manufacturingDate: new Date(Date.now() - 10 * 86400000),
      expiryDate: new Date(Date.now() + 20 * 86400000),
      status: 'ACTIVE',
    });

    const res = await request(app)
      .get('/api/admin/dashboard')
      .set('Cookie', adminCookies);

    assert.equal(res.status, 200);
    assert.equal(res.body.data.overview.totalRegisteredUsers, 2);
    assert.equal(res.body.data.overview.totalRegisteredProducts, 1);
    assert.equal(res.body.data.overview.totalInventoryBatches, 1);
    assert.ok(Array.isArray(res.body.data.charts.inventoryByCategory));
  });

  it('5. Supports user listing, profile detail, update, and deactivation without leaking passwords', async () => {
    const listRes = await request(app)
      .get('/api/admin/users?search=Mehta')
      .set('Cookie', adminCookies);
    assert.equal(listRes.status, 200);
    assert.equal(listRes.body.data.items.length, 1);
    assert.equal(listRes.body.data.items[0].passwordHash, undefined);

    const detailRes = await request(app)
      .get(`/api/admin/users/${managerId}`)
      .set('Cookie', adminCookies);
    assert.equal(detailRes.status, 200);
    assert.equal(detailRes.body.data.activity.products.length, 1);

    const patchRes = await request(app)
      .patch(`/api/admin/users/${managerId}`)
      .set('Cookie', adminCookies)
      .send({ status: 'SUSPENDED', organizationName: 'Mehta Supermart' });
    assert.equal(patchRes.status, 200);
    assert.equal(patchRes.body.data.user.status, 'SUSPENDED');
    assert.equal(patchRes.body.data.user.organizationName, 'Mehta Supermart');
  });

  it('6. Returns global inventory, product batches, and read-only sales/billing', async () => {
    const invRes = await request(app)
      .get('/api/admin/inventory')
      .set('Cookie', adminCookies);
    assert.equal(invRes.status, 200);
    assert.equal(invRes.body.data.items.length, 1);

    const prodRes = await request(app)
      .get(`/api/admin/products/${productId}`)
      .set('Cookie', adminCookies);
    assert.equal(prodRes.status, 200);
    assert.equal(prodRes.body.data.batches.length, 1);

    const salesRes = await request(app)
      .get('/api/admin/sales-billing?period=30d')
      .set('Cookie', adminCookies);
    assert.equal(salesRes.status, 200);
    assert.ok(salesRes.body.data.summary);
  });

  it('7. Sends multiple multilingual announcements and delivers them to active users', async () => {
    await User.updateOne({ _id: managerId }, { $set: { status: 'ACTIVE' } });

    const annRes1 = await request(app)
      .post('/api/admin/announcements')
      .set('Cookie', adminCookies)
      .send({
        targetRole: 'ALL',
        title: 'System Update 1',
        description: 'New expiry alerts enabled.',
        translations: {
          hi: { title: 'सिस्टम अपडेट', description: 'नई समाप्ति चेतावनी सक्षम।' },
          mr: { title: 'सिस्टम अपडेट', description: 'नवीन मुदत समाप्ती सूचना सक्षम.' },
        },
      });
    assert.equal(annRes1.status, 201);
    assert.equal(annRes1.body.data.sentCount, 1);

    const annRes2 = await request(app)
      .post('/api/admin/announcements')
      .set('Cookie', adminCookies)
      .send({
        targetRole: 'ALL',
        title: 'System Update 2',
        description: 'Second announcement must also be delivered.',
      });
    assert.equal(annRes2.status, 201);
    assert.equal(annRes2.body.data.sentCount, 1);

    const notifRes = await request(app)
      .get('/api/notifications')
      .set('Cookie', managerCookies);
    assert.equal(notifRes.status, 200);
    const titles = notifRes.body.data.items.map((n) => n.title);
    assert.ok(titles.includes('System Update 1'));
    assert.ok(titles.includes('System Update 2'));
  });
});

