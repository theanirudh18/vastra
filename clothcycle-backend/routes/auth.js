import express from 'express';
import { getAuthRateLimits } from '../config/constants.js';
import {
  signup,
  login,
  forgotPassword,
  resetPassword,
} from '../controllers/authController.js';
import { createIpRateLimiter } from '../middleware/rateLimit.js';

const router = express.Router();
const authLimits = getAuthRateLimits();
const windowMs = authLimits.windowMinutes * 60_000;

const signupLimiter = createIpRateLimiter({
  windowMs,
  maxRequests: authLimits.signupIpMax,
  message: 'Too many signup attempts. Please try again later.',
});

const loginLimiter = createIpRateLimiter({
  windowMs,
  maxRequests: authLimits.loginIpMax,
  message: 'Too many login attempts. Please try again later.',
});

const resetSubmitLimiter = createIpRateLimiter({
  windowMs,
  maxRequests: authLimits.resetSubmitIpMax,
  message: 'Too many password reset attempts. Please try again later.',
});

router.post('/signup', signupLimiter, signup);
router.post('/login', loginLimiter, login);
router.post('/forgot-password', forgotPassword);
router.post('/reset-password', resetSubmitLimiter, resetPassword);

export default router;

