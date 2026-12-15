import { Router } from 'express';
import * as authController from '../controllers/auth.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { authLoginRateLimiter } from '../middleware/rateLimiter.js';
import { validate } from '../middleware/validate.js';
import {
  bootstrapBodySchema,
  changePasswordBodySchema,
  forgotPasswordBodySchema,
  loginBodySchema,
  passwordOtpBodySchema,
  refreshBodySchema,
  resetPasswordBodySchema,
} from '../validators/auth.validator.js';

export const authRouter = Router();

authRouter.get('/status', authController.getStatus);
authRouter.post('/bootstrap', validate({ body: bootstrapBodySchema }), authController.bootstrap);
authRouter.post('/login', authLoginRateLimiter, validate({ body: loginBodySchema }), authController.login);
authRouter.post('/refresh', validate({ body: refreshBodySchema }), authController.refresh);
authRouter.post('/logout', authController.logout);
authRouter.post('/logout-all', requireAuth, authController.logoutAll);
authRouter.get('/me', requireAuth, authController.me);
authRouter.post(
  '/change-password',
  requireAuth,
  authLoginRateLimiter,
  validate({ body: changePasswordBodySchema }),
  authController.changePassword
);
authRouter.post(
  '/change-password/verify',
  requireAuth,
  authLoginRateLimiter,
  validate({ body: passwordOtpBodySchema }),
  authController.verifyPasswordChange
);
authRouter.post(
  '/forgot-password',
  authLoginRateLimiter,
  validate({ body: forgotPasswordBodySchema }),
  authController.forgotPassword
);
authRouter.post(
  '/reset-password',
  authLoginRateLimiter,
  validate({ body: resetPasswordBodySchema }),
  authController.resetPassword
);
