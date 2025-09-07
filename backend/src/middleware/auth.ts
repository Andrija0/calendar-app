import type { Request, Response, NextFunction } from 'express';
import { AuthenticationError } from '../utils/errors.js';
import { AuthService } from '../services/auth.js';

export function requireAuth(req: Request, res: Response, next: NextFunction) {
  try {
    const cookie = req.cookies?.session as string | undefined;

    if (!cookie) {
      throw new AuthenticationError('No session cookie provided');
    }

    const session = AuthService.parseSessionCookie(cookie);

    req.session = session;

    next();
  } catch (error) {
    if (error instanceof AuthenticationError) {
      next(error);
    } else {
      next(new AuthenticationError('Invalid session'));
    }
  }
}
