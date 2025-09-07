import { Router } from 'express';
import type { Request, Response } from 'express';
import { generateAuthUrl } from '../services/google.js';
import { AuthService } from '../services/auth.js';
import { config } from '../config/index.js';
import { asyncHandler } from '../middleware/errorHandler.js';
import { validateRequest } from '../middleware/validation.js';
import { authCallbackSchema } from '../validation/schemas.js';
import { ValidationError } from '../utils/errors.js';
import { logger } from '../utils/logger.js';

const router = Router();

/**
 * Redirect to Google OAuth
 */
router.get('/google', (req: Request, res: Response) => {
  const state = (req.query.state as string) || undefined;
  const url = generateAuthUrl(state);

  logger.info('Redirecting to Google OAuth', { state });
  res.redirect(url);
});

/**
 * Handle Google OAuth callback
 */
router.get(
  '/google/callback',
  validateRequest({
    query: authCallbackSchema.partial(), // Make all fields optional for query params
  }),
  asyncHandler(async (req: Request, res: Response) => {
    const code = req.query.code as string;

    if (!code) {
      throw new ValidationError('Missing authorization code');
    }

    logger.info('Processing OAuth callback', { hasCode: !!code });

    const { user, sessionCookie } = await AuthService.handleOAuthCallback(code);

    // Set session cookie
    res.cookie('session', JSON.stringify(sessionCookie), {
      httpOnly: true,
      secure: config.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 24 * 60 * 60 * 1000, // 24 hours
    });

    logger.info('OAuth callback completed successfully', {
      userId: user.id,
      email: user.email,
    });

    res.redirect(config.FRONTEND_URL);
  }),
);

/**
 * Logout user
 */
router.post('/logout', (req: Request, res: Response) => {
  res.clearCookie('session');
  logger.info('User logged out');
  res.json({ success: true });
});

export default router;
