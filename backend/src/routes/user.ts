import { Router } from 'express';
import type { Request, Response } from 'express';

const router = Router();

router.get('/me', (req: Request, res: Response) => {
  try {
    const cookie = req.cookies?.session as string | undefined;
    if (!cookie) {
      return res.status(401).json({ authenticated: false });
    }
    const session = JSON.parse(cookie) as { email: string; name: string };

    res.json({ authenticated: true, user: { email: session.email, name: session.name } });
  } catch (err) {
    console.error(err);
    res.status(401).json({ authenticated: false });
  }
});

export default router;
