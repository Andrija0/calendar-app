import type { Request, Response, NextFunction } from 'express';
import type { SessionCookie } from '../types/session.js';

export function requireAuth(req: Request, res: Response, next: NextFunction) {
  try {
    const cookie = req.cookies?.session as string | undefined;

    if (!cookie) {
      return res.status(401).json({ error: 'Unauthenticated' });
    }

    const session = JSON.parse(cookie) as SessionCookie;
    if (!session?.accessToken || !session?.userId)
      return res.status(401).json({ error: 'Invalid session' });

    req.session = session;

    next();
  } catch (err) {
    return res.status(401).json({ error: 'Invalid session' });
  }
}
