import { OAuth2Client } from 'google-auth-library';
import { google } from 'googleapis';

export function getOAuthClient(): OAuth2Client {
  const clientId = process.env.GOOGLE_CLIENT_ID || '';
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET || '';
  const redirectUri = process.env.GOOGLE_REDIRECT_URI || '';

  return new OAuth2Client(clientId, clientSecret, redirectUri);
}

export function getGoogleCalendar(accessToken: string, refreshToken?: string) {
  const oAuth2Client = getOAuthClient();
  oAuth2Client.setCredentials({ access_token: accessToken, refresh_token: refreshToken ?? null });

  return google.calendar({ version: 'v3', auth: oAuth2Client });
}

export function generateAuthUrl(state?: string) {
  const oAuth2Client = getOAuthClient();
  const opts: any = {
    access_type: 'offline',
    prompt: 'consent',
    scope: [
      'https://www.googleapis.com/auth/userinfo.email',
      'https://www.googleapis.com/auth/userinfo.profile',
      'https://www.googleapis.com/auth/calendar',
      'https://www.googleapis.com/auth/calendar.events',
      'openid',
    ],
  };

  if (state) {
    opts.state = state;
  }

  return oAuth2Client.generateAuthUrl(opts);
}

export async function exchangeCodeForTokens(code: string) {
  const oAuth2Client = getOAuthClient();
  const { tokens } = await oAuth2Client.getToken(code);

  return tokens;
}
