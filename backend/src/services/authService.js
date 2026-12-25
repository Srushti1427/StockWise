import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import AuditLog from '../models/AuditLog.js';
import env from '../config/env.js';
import ApiError from '../utils/ApiError.js';
import {
  ACCOUNT_STATUSES,
  PUBLIC_REGISTER_ROLES,
  ROLES,
} from '../constants/roles.js';
import { createNotification } from './notificationService.js';

const SALT_ROUNDS = 12;

function getJwtSecret() {
  if (!env.jwtSecret) {
    throw new ApiError(500, 'JWT_SECRET is not configured on the server');
  }
  return env.jwtSecret;
}

/**
 * Signs a JWT containing only the subject user ID.
 * Role and status are always verified from the database on each request.
 */
export function signAuthToken(userId) {
  return jwt.sign({ sub: String(userId) }, getJwtSecret(), {
    expiresIn: env.jwtExpiresIn,
  });
}

/**
 * Verifies a JWT string and returns its decoded payload.
 */
export function verifyAuthToken(token) {
  return jwt.verify(token, getJwtSecret());
}

/**
 * Registers a new user directly with hashed password and validated role.
 */
export async function registerUser(payload) {
  const email = payload.email.trim().toLowerCase();

  if (!PUBLIC_REGISTER_ROLES.includes(payload.role)) {
    throw new ApiError(400, 'Invalid account role');
  }

  const existingUser = await User.findOne({ email });
  if (existingUser) {
    throw new ApiError(409, 'An account with this email already exists');
  }

  const passwordHash = await bcrypt.hash(payload.password, SALT_ROUNDS);

  const user = await User.create({
    fullName: payload.fullName.trim(),
    email,
    passwordHash,
    organizationName: payload.organizationName.trim(),
    role: payload.role,
    contactInfo: {
      phone: payload.contactInfo?.phone?.trim() || '',
      alternateEmail: payload.contactInfo?.alternateEmail?.trim().toLowerCase() || '',
    },
    address: {
      street: payload.address?.street?.trim() || '',
      city: payload.address?.city?.trim() || '',
      state: payload.address?.state?.trim() || '',
      postalCode: payload.address?.postalCode?.trim() || '',
    },
    status: ACCOUNT_STATUSES.ACTIVE,
    preferredLanguage: ['en', 'hi', 'mr'].includes(payload.preferredLanguage)
      ? payload.preferredLanguage
      : 'en',
  });

  const token = signAuthToken(user._id);

  await createNotification({
    recipient: user._id,
    category: 'SYSTEM',
    eventType: 'SYSTEM_ANNOUNCEMENT',
    title: 'Welcome to StockWise',
    description: `Your ${user.organizationName} account is active. Start managing stock, billing, and transfers.`,
    severity: 'INFO',
    relatedEntity: { entityType: 'User', entityId: user._id },
    actionUrl: '/',
    dedupeKey: `welcome:${user._id}`,
  });

  return { user: user.toJSON(), token };
}

/**
 * Authenticates a user by email and password.
 * When adminOnly is true, rejects non-ADMIN accounts with 403 Forbidden.
 */
export async function loginUser({ email, password, adminOnly = false, ipAddress = '' }) {
  const normalizedEmail = email.trim().toLowerCase();
  const user = await User.findOne({ email: normalizedEmail }).select('+passwordHash');

  if (!user) {
    throw new ApiError(401, 'Invalid email or password');
  }

  if (user.status !== ACCOUNT_STATUSES.ACTIVE) {
    throw new ApiError(403, 'Account is not active. Please contact support.');
  }

  const isPasswordValid = await bcrypt.compare(password, user.passwordHash);
  if (!isPasswordValid) {
    throw new ApiError(401, 'Invalid email or password');
  }

  if (adminOnly && user.role !== ROLES.ADMIN) {
    throw new ApiError(403, 'Admin privileges are required to sign in here.');
  }

  user.lastLoginAt = new Date();
  await user.save();

  if (user.role === ROLES.ADMIN) {
    await AuditLog.create({
      admin: user._id,
      actionType: 'ADMIN_LOGIN',
      description: `Admin signed in (${user.email})`,
      affectedEntity: {
        entityType: 'User',
        entityId: user._id,
        label: user.email,
      },
      ipAddress: String(ipAddress || ''),
    });
  }

  const token = signAuthToken(user._id);

  await createNotification({
    recipient: user._id,
    category: 'SYSTEM',
    eventType: 'SYSTEM_ANNOUNCEMENT',
    title: 'Welcome to StockWise',
    description: `Your ${user.organizationName} account is active. Start managing stock, billing, and transfers.`,
    severity: 'INFO',
    relatedEntity: { entityType: 'User', entityId: user._id },
    actionUrl: '/',
    dedupeKey: `welcome:${user._id}`,
  });

  return { user: user.toJSON(), token };
}

/**
 * Updates allowed profile fields for the authenticated user.
 * Explicitly prevents modification of role, status, or passwordHash.
 */
export async function updateUserProfile(userId, payload) {
  const updates = {};

  if (typeof payload.fullName === 'string' && payload.fullName.trim()) {
    updates.fullName = payload.fullName.trim();
  }
  if (typeof payload.organizationName === 'string' && payload.organizationName.trim()) {
    updates.organizationName = payload.organizationName.trim();
  }
  if (payload.contactInfo) {
    updates.contactInfo = {
      phone: payload.contactInfo.phone?.trim() || '',
      alternateEmail: payload.contactInfo.alternateEmail?.trim().toLowerCase() || '',
    };
  }
  if (payload.address) {
    updates.address = {
      street: payload.address.street?.trim() || '',
      city: payload.address.city?.trim() || '',
      state: payload.address.state?.trim() || '',
      postalCode: payload.address.postalCode?.trim() || '',
    };
  }
  if (
    typeof payload.preferredLanguage === 'string' &&
    ['en', 'hi', 'mr'].includes(payload.preferredLanguage)
  ) {
    updates.preferredLanguage = payload.preferredLanguage;
  }

  const updated = await User.findByIdAndUpdate(userId, updates, {
    new: true,
    runValidators: true,
  });

  if (!updated) {
    throw new ApiError(404, 'User not found');
  }

  await createNotification({
    recipient: userId,
    category: 'SYSTEM',
    eventType: 'ACCOUNT_UPDATED',
    title: 'Account profile updated',
    description: 'Your shop profile or account preferences were updated.',
    severity: 'INFO',
    relatedEntity: { entityType: 'User', entityId: userId },
    actionUrl: '/profile',
  });

  return updated.toJSON();
}
