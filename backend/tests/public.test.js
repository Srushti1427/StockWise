import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import request from 'supertest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import app from '../src/app.js';
import User from '../src/models/User.js';
import { ROLES } from '../src/constants/roles.js';

let mongoServer;
const PASSWORD = 'StockWise@2026!';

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

describe('Public Landing APIs: Feedback Moderation & Project Appreciation Likes', () => {
  let managerCookies;
  let receiverCookies;
  let adminCookies;
  let feedbackId;

  it('setup: registers manager, receiver, and admin accounts', async () => {
    const res1 = await request(app).post('/api/auth/register').send({
      fullName: 'Mod Manager',
      email: 'mod@public.test',
      password: PASSWORD,
      organizationName: 'Mod Shop',
      role: ROLES.BUSINESS_MANAGER,
    });
    assert.equal(res1.status, 201);
    managerCookies = res1.headers['set-cookie'];

    const res2 = await request(app).post('/api/auth/register').send({
      fullName: 'Receiver User',
      email: 'recv@public.test',
      password: PASSWORD,
      organizationName: 'Recv Shop',
      role: ROLES.RECEIVING_BUSINESS,
    });
    assert.equal(res2.status, 201);
    receiverCookies = res2.headers['set-cookie'];

    const passwordHash = await bcrypt.hash(PASSWORD, 12);
    await User.create({
      fullName: 'Public Admin',
      email: 'admin@public.test',
      passwordHash,
      organizationName: 'StockWise Admin',
      role: ROLES.ADMIN,
      status: 'ACTIVE',
    });
    const adminLogin = await request(app).post('/api/auth/admin-login').send({
      email: 'admin@public.test',
      password: PASSWORD,
    });
    assert.equal(adminLogin.status, 200);
    adminCookies = adminLogin.headers['set-cookie'];
  });

  it('1. Submits feedback as PENDING, sanitizes input, and only publishes after approval', async () => {
    const submitRes = await request(app).post('/api/public/feedback').send({
      name: '<b>Asha</b>',
      email: 'asha@example.com',
      message: 'Very helpful <script>alert(1)</script> for daily shop stock.',
      rating: 5,
    });
    assert.equal(submitRes.status, 201);
    feedbackId = submitRes.body.data.feedback._id;
    assert.equal(submitRes.body.data.feedback.status, 'PENDING');
    assert.ok(!submitRes.body.data.feedback.message.includes('<script>'));

    // Public list must NOT show PENDING feedback
    const publicBefore = await request(app).get('/api/public/feedback');
    assert.equal(publicBefore.status, 200);
    assert.equal(publicBefore.body.data.items.length, 0);

    // Non-admin (receiver and business manager) cannot moderate
    const forbidRecv = await request(app)
      .patch(`/api/public/feedback/${feedbackId}/moderate`)
      .set('Cookie', receiverCookies)
      .send({ status: 'APPROVED' });
    assert.equal(forbidRecv.status, 403);

    const forbidMgr = await request(app)
      .patch(`/api/public/feedback/${feedbackId}/moderate`)
      .set('Cookie', managerCookies)
      .send({ status: 'APPROVED' });
    assert.equal(forbidMgr.status, 403);

    // Admin approves feedback
    const modRes = await request(app)
      .patch(`/api/public/feedback/${feedbackId}/moderate`)
      .set('Cookie', adminCookies)
      .send({ status: 'APPROVED' });
    assert.equal(modRes.status, 200);
    assert.equal(modRes.body.data.feedback.status, 'APPROVED');

    // Public list now includes approved feedback
    const publicAfter = await request(app).get('/api/public/feedback');
    assert.equal(publicAfter.status, 200);
    assert.equal(publicAfter.body.data.items.length, 1);

    // Delete works for admin
    const delRes = await request(app)
      .delete(`/api/public/feedback/${feedbackId}`)
      .set('Cookie', adminCookies);
    assert.equal(delRes.status, 200);
  });

  it('2. Toggles project likes for anonymous visitors and authenticated users without duplicates', async () => {
    // Anonymous visitor toggle on
    const anon1 = await request(app).post('/api/public/likes/toggle');
    assert.equal(anon1.status, 200);
    assert.equal(anon1.body.data.totalLikes, 1);
    assert.equal(anon1.body.data.likedByMe, true);
    const visitorCookies = anon1.headers['set-cookie'];
    assert.ok(visitorCookies?.some((c) => c.startsWith('sw_visitor_id=')));

    // Authenticated user toggle on -> totalLikes = 2
    const auth1 = await request(app)
      .post('/api/public/likes/toggle')
      .set('Cookie', managerCookies);
    assert.equal(auth1.status, 200);
    assert.equal(auth1.body.data.totalLikes, 2);
    assert.equal(auth1.body.data.likedByMe, true);

    // Anonymous visitor toggle off -> totalLikes = 1
    const anon2 = await request(app)
      .post('/api/public/likes/toggle')
      .set('Cookie', visitorCookies);
    assert.equal(anon2.status, 200);
    assert.equal(anon2.body.data.totalLikes, 1);
    assert.equal(anon2.body.data.likedByMe, false);
  });
});

