import { Router } from 'express';
import type { Request, Response } from 'express';
import { generateAuthUrl, exchangeCodeForTokens, getOAuthClient } from '../services/google.js';
import axios from 'axios';
import prisma from '../utils/prisma.js';
import { syncUserEvents } from '../services/sync.js';

const router = Router();

router.get('/google', (req: Request, res: Response) => {
  const state = (req.query.state as string) || undefined;
  const url = generateAuthUrl(state);

  res.redirect(url);
});

router.get('/google/callback', async (req: Request, res: Response) => {
  try {
    const code = req.query.code as string;
    if (!code) {
      return res.status(400).send('Missing code');
    }
    const tokens = await exchangeCodeForTokens(code);
    const accessToken = tokens.access_token as string;
    const refreshToken = tokens.refresh_token as string | undefined;
    const idToken = tokens.id_token as string | undefined;

    let email = '';
    let name = '';
    let googleId = '';

    if (idToken) {
      const client = getOAuthClient();
      const audience = process.env.GOOGLE_CLIENT_ID || '';
      const ticket = await client.verifyIdToken({ idToken, audience });
      const payload = ticket.getPayload();
      email = payload?.email || '';
      name = payload?.name || '';
      googleId = payload?.sub || '';
    } else {
      const userInfo = await axios.get('https://www.googleapis.com/oauth2/v2/userinfo', {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      email = userInfo.data.email;
      name = userInfo.data.name;
      googleId = userInfo.data.id;
    }

    const user = await prisma.user.upsert({
      where: { googleId },
      update: {
        email,
        name,
        accessToken,
        refreshToken: refreshToken || '',
        tokenExpiry: tokens.expiry_date ? new Date(tokens.expiry_date) : null,
      },
      create: {
        email,
        name,
        googleId,
        accessToken,
        refreshToken: refreshToken || '',
        tokenExpiry: tokens.expiry_date ? new Date(tokens.expiry_date) : null,
      },
    });
    const cookiePayload = { email, name, accessToken, refreshToken, userId: user.id };

    res.cookie('session', JSON.stringify(cookiePayload), {
      httpOnly: true,
      secure: false,
      sameSite: 'lax',
    });

    // Initial sync of 3 months
    try {
      await syncUserEvents(user.id, accessToken, refreshToken);
    } catch (e) {
      console.warn('Initial sync failed:', e);
    }
    const redirect = process.env.FRONTEND_URL || 'http://localhost:5173';

    res.redirect(redirect);
  } catch (err) {
    console.error(err);
    res.status(500).send('OAuth failed');
  }
});

router.post('/logout', (_req: Request, res: Response) => {
  res.clearCookie('session');
  res.json({ ok: true });
});

export default router;
