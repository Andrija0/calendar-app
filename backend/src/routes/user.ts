import { Router } from 'express';
import type { Request, Response } from 'express';
import { UserService } from '../services/user.js';
import { AuthService } from '../services/auth.js';
import { asyncHandler } from '../middleware/errorHandler.js';
import { logger } from '../utils/logger.js';

const router = Router();

/**
 * Get current user information
 */
router.get(
  '/me',
  asyncHandler(async (req: Request, res: Response) => {
    const cookie = req.cookies?.session as string | undefined;

    if (!cookie) {
      logger.debug('No session cookie found');
      return res.json({ authenticated: false });
    }

    try {
      const session = AuthService.parseSessionCookie(cookie);
      const userInfo = UserService.getUserInfoFromSession(session);

      logger.debug('User info retrieved successfully', { userId: session.userId });
      res.json(userInfo);
    } catch (error) {
      logger.debug('Failed to parse session cookie', { error: (error as Error).message });
      res.json({ authenticated: false });
    }
  }),
);

export default router;
