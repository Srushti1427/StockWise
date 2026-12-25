import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import env from '../config/env.js';
import { connectDatabase } from '../config/db.js';
import User from '../models/User.js';
import { ACCOUNT_STATUSES, ROLES } from '../constants/roles.js';

/**
 * Safely creates or updates the initial ADMIN user using environment variables:
 *   ADMIN_EMAIL, ADMIN_PASSWORD, ADMIN_NAME (optional)
 * Run with: npm --prefix backend run seed:admin
 */
async function seedAdmin() {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  const fullName = process.env.ADMIN_NAME?.trim() || 'StockWise Administrator';

  if (!email || !password) {
    console.error(
      '[SEED_ADMIN] Missing ADMIN_EMAIL or ADMIN_PASSWORD environment variables.'
    );
    process.exit(1);
  }

  if (password.length < 8) {
    console.error('[SEED_ADMIN] ADMIN_PASSWORD must be at least 8 characters.');
    process.exit(1);
  }

  await connectDatabase(env.mongodbUri);

  const passwordHash = await bcrypt.hash(password, 12);
  const existing = await User.findOne({ email });

  if (existing) {
    existing.role = ROLES.ADMIN;
    existing.status = ACCOUNT_STATUSES.ACTIVE;
    existing.passwordHash = passwordHash;
    existing.fullName = fullName;
    await existing.save();
    console.log(`[SEED_ADMIN] Updated existing ADMIN account: ${email}`);
  } else {
    await User.create({
      fullName,
      email,
      passwordHash,
      organizationName: 'StockWise Platform Administration',
      role: ROLES.ADMIN,
      status: ACCOUNT_STATUSES.ACTIVE,
      preferredLanguage: 'en',
    });
    console.log(`[SEED_ADMIN] Created initial ADMIN account: ${email}`);
  }

  await mongoose.disconnect();
}

seedAdmin().catch(async (err) => {
  console.error('[SEED_ADMIN] Failed:', err.message);
  await mongoose.disconnect();
  process.exit(1);
});

