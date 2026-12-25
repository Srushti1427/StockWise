import env from '../config/env.js';
import asyncHandler from '../utils/asyncHandler.js';
import {
  loginUser,
  registerUser,
  updateUserProfile,
} from '../services/authService.js';

function getCookieOptions() {
  const isProd = env.nodeEnv === 'production';
  return {
    httpOnly: true,
    sameSite: isProd ? 'none' : 'lax',
    secure: isProd,
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: '/',
  };
}

/**
 * POST /api/auth/register
 */
export const register = asyncHandler(async (req, res) => {
  const { user, token } = await registerUser(req.body);

  res.cookie(env.jwtCookieName, token, getCookieOptions());
  res.status(201).json({
    success: true,
    message: 'Account registered successfully',
    data: { user },
  });
});

/**
 * POST /api/auth/login
 */
export const login = asyncHandler(async (req, res) => {
  const { user, token } = await loginUser({
    ...req.body,
    ipAddress: req.ip,
  });

  res.cookie(env.jwtCookieName, token, getCookieOptions());
  res.status(200).json({
    success: true,
    message: 'Logged in successfully',
    data: { user },
  });
});

/**
 * POST /api/auth/admin-login
 */
export const adminLogin = asyncHandler(async (req, res) => {
  const { user, token } = await loginUser({
    ...req.body,
    adminOnly: true,
    ipAddress: req.ip,
  });

  res.cookie(env.jwtCookieName, token, getCookieOptions());
  res.status(200).json({
    success: true,
    message: 'Admin signed in successfully',
    data: { user },
  });
});

/**
 * GET /api/auth/me
 */
export const getMe = asyncHandler(async (req, res) => {
  res.status(200).json({
    success: true,
    data: { user: req.user },
  });
});

/**
 * PATCH /api/auth/me
 */
export const updateMe = asyncHandler(async (req, res) => {
  const user = await updateUserProfile(req.user._id, req.body);
  res.status(200).json({
    success: true,
    message: 'Profile updated successfully',
    data: { user },
  });
});

/**
 * POST /api/auth/logout
 */
export const logout = asyncHandler(async (_req, res) => {
  const isProd = env.nodeEnv === 'production';
  res.clearCookie(env.jwtCookieName, {
    httpOnly: true,
    sameSite: isProd ? 'none' : 'lax',
    secure: isProd,
    path: '/',
  });

  res.status(200).json({
    success: true,
    message: 'Logged out successfully',
  });
});
