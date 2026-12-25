import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import request from 'supertest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import app from '../src/app.js';
import { ROLES } from '../src/constants/roles.js';

let mongoServer;

const STRONG_PASSWORD = 'StockWise@2026!';

before(async () => {
  mongoServer = await MongoMemoryServer.create();
  const uri = mongoServer.getUri();
  await mongoose.connect(uri);
});

after(async () => {
  await mongoose.disconnect();
  if (mongoServer) {
    await mongoServer.stop();
  }
});

describe('Phase 3: Authentication & Role-Based Access Control', () => {
  let managerCookies;
  let managerId;
  let receivingCookies;
  let recoveryCookies;

  it('1. Successful registration for BUSINESS_MANAGER (password hashed, HTTP-only cookie set)', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({
        fullName: 'Maya Lin',
        email: 'maya@freshharvest.com',
        password: STRONG_PASSWORD,
        organizationName: 'FreshHarvest Market',
        role: ROLES.BUSINESS_MANAGER,
        contactInfo: { phone: '+1 555 100 2000' },
        address: { city: 'Austin', state: 'TX' },
      });

    assert.equal(res.status, 201);
    assert.equal(res.body.success, true);
    assert.equal(res.body.data.user.email, 'maya@freshharvest.com');
    assert.equal(res.body.data.user.role, ROLES.BUSINESS_MANAGER);
    assert.equal(res.body.data.user.passwordHash, undefined);
    assert.ok(res.headers['set-cookie']?.[0]?.includes('stockwise_token='));

    managerCookies = res.headers['set-cookie'];
    managerId = res.body.data.user._id;
  });

  it('2. Rejects duplicate email registration with 409 Conflict', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({
        fullName: 'Maya Duplicate',
        email: 'maya@freshharvest.com',
        password: STRONG_PASSWORD,
        organizationName: 'Other Org',
        role: ROLES.BUSINESS_MANAGER,
      });

    assert.equal(res.status, 409);
    assert.equal(res.body.success, false);
  });

  it('3. Rejects weak password and invalid role (prevents privilege escalation)', async () => {
    const weakRes = await request(app)
      .post('/api/auth/register')
      .send({
        fullName: 'Weak Pass User',
        email: 'weak@example.com',
        password: '123',
        organizationName: 'Test Org',
        role: ROLES.BUSINESS_MANAGER,
      });
    assert.equal(weakRes.status, 400);

    const adminRoleRes = await request(app)
      .post('/api/auth/register')
      .send({
        fullName: 'Escalation Attempt',
        email: 'admin@example.com',
        password: STRONG_PASSWORD,
        organizationName: 'Test Org',
        role: 'SUPER_ADMIN',
      });
    assert.equal(adminRoleRes.status, 400);
  });

  it('4. Successful login with valid credentials', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({
        email: 'maya@freshharvest.com',
        password: STRONG_PASSWORD,
      });

    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);
    assert.equal(res.body.data.user.email, 'maya@freshharvest.com');
    assert.ok(res.headers['set-cookie']?.[0]?.includes('stockwise_token='));
  });

  it('5. Rejects incorrect password with 401 Unauthorized', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({
        email: 'maya@freshharvest.com',
        password: 'WrongPassword@999',
      });

    assert.equal(res.status, 401);
    assert.equal(res.body.success, false);
  });

  it('6. Rejects missing or invalid JWT on protected /api/auth/me route', async () => {
    const noTokenRes = await request(app).get('/api/auth/me');
    assert.equal(noTokenRes.status, 401);

    const badTokenRes = await request(app)
      .get('/api/auth/me')
      .set('Authorization', 'Bearer invalid.jwt.token');
    assert.equal(badTokenRes.status, 401);
  });

  it('7. Allows authenticated access to /api/auth/me and enforces role & ownership restrictions', async () => {
    // Register RECEIVING_BUSINESS and RECOVERY_ORGANIZATION accounts
    const recvRes = await request(app)
      .post('/api/auth/register')
      .send({
        fullName: 'Sam Patel',
        email: 'sam@citygrocers.com',
        password: STRONG_PASSWORD,
        organizationName: 'City Grocers Co-op',
        role: ROLES.RECEIVING_BUSINESS,
      });
    assert.equal(recvRes.status, 201);
    receivingCookies = recvRes.headers['set-cookie'];
    const receivingId = recvRes.body.data.user._id;

    const recovRes = await request(app)
      .post('/api/auth/register')
      .send({
        fullName: 'Elena Gomez',
        email: 'elena@foodrescue.org',
        password: STRONG_PASSWORD,
        organizationName: 'Metro Food Rescue',
        role: ROLES.RECOVERY_ORGANIZATION,
      });
    assert.equal(recovRes.status, 201);
    recoveryCookies = recovRes.headers['set-cookie'];

    // Protected /api/auth/me works with valid cookie
    const meRes = await request(app)
      .get('/api/auth/me')
      .set('Cookie', managerCookies);
    assert.equal(meRes.status, 200);
    assert.equal(meRes.body.data.user.email, 'maya@freshharvest.com');

    // BUSINESS_MANAGER can access own business inventory
    const ownInvRes = await request(app)
      .get(`/api/access/business/inventory/${managerId}`)
      .set('Cookie', managerCookies);
    assert.equal(ownInvRes.status, 200);

    // BUSINESS_MANAGER cannot access another business's private inventory (ownership check)
    const otherInvRes = await request(app)
      .get(`/api/access/business/inventory/${receivingId}`)
      .set('Cookie', managerCookies);
    assert.equal(otherInvRes.status, 403);

    // RECEIVING_BUSINESS cannot access BUSINESS_MANAGER-only inventory route
    const recvBlockedRes = await request(app)
      .get('/api/access/business/inventory')
      .set('Cookie', receivingCookies);
    assert.equal(recvBlockedRes.status, 403);

    // RECEIVING_BUSINESS can access surplus marketplace
    const recvMarketRes = await request(app)
      .get('/api/access/marketplace/surplus')
      .set('Cookie', receivingCookies);
    assert.equal(recvMarketRes.status, 200);

    // RECOVERY_ORGANIZATION can access eligible donations, but not business inventory
    const recovDonationsRes = await request(app)
      .get('/api/access/donations/eligible')
      .set('Cookie', recoveryCookies);
    assert.equal(recovDonationsRes.status, 200);

    const recovBlockedRes = await request(app)
      .get('/api/access/business/inventory')
      .set('Cookie', recoveryCookies);
    assert.equal(recovBlockedRes.status, 403);
  });

  it('8. Logout clears HTTP-only cookie', async () => {
    const res = await request(app)
      .post('/api/auth/logout')
      .set('Cookie', managerCookies);

    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);
    assert.ok(res.headers['set-cookie']?.[0]?.includes('stockwise_token=;'));
  });

  it('9. Persists preferredLanguage independently per user and rejects invalid codes', async () => {
    // Manager updates preferredLanguage to Hindi ('hi')
    const patchMgr = await request(app)
      .patch('/api/auth/me')
      .set('Cookie', managerCookies)
      .send({ preferredLanguage: 'hi' });
    assert.equal(patchMgr.status, 200);
    assert.equal(patchMgr.body.data.user.preferredLanguage, 'hi');

    // Receiving business updates preferredLanguage to Marathi ('mr')
    const patchRecv = await request(app)
      .patch('/api/auth/me')
      .set('Cookie', receivingCookies)
      .send({ preferredLanguage: 'mr' });
    assert.equal(patchRecv.status, 200);
    assert.equal(patchRecv.body.data.user.preferredLanguage, 'mr');

    // Manager's language remains 'hi'
    const meMgr = await request(app)
      .get('/api/auth/me')
      .set('Cookie', managerCookies);
    assert.equal(meMgr.body.data.user.preferredLanguage, 'hi');

    // Invalid language code rejected with 400
    const badLang = await request(app)
      .patch('/api/auth/me')
      .set('Cookie', managerCookies)
      .send({ preferredLanguage: 'fr' });
    assert.equal(badLang.status, 400);
  });

  it('10. Enforces HTTP 429 rate limiting on auth endpoints', async () => {
    for (let i = 0; i < 10; i += 1) {
      await request(app)
        .post('/api/auth/admin-login')
        .set('x-enable-rate-limit', 'true')
        .send({ email: 'maya@freshharvest.com', password: STRONG_PASSWORD });
    }
    const throttled = await request(app)
      .post('/api/auth/admin-login')
      .set('x-enable-rate-limit', 'true')
      .send({ email: 'maya@freshharvest.com', password: STRONG_PASSWORD });
    assert.equal(throttled.status, 429);
  });
});
