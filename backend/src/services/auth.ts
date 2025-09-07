import axios from 'axios';
import { config } from '../config/index.js';
import { getOAuthClient, exchangeCodeForTokens } from './google.js';
import prisma from '../utils/prisma.js';
import { syncUserEvents } from './sync.js';
import type { SessionCookie } from '../types/session.js';

export interface AuthTokens {
  access_token: string | null | undefined;
  refresh_token?: string | null | undefined;
  id_token?: string | null | undefined;
  expiry_date?: number | null | undefined;
}

export interface UserProfile {
  email: string;
  name: string;
  googleId: string;
}

export class AuthService {
  /**
   * Handles the complete OAuth callback flow
   */
  static async handleOAuthCallback(
    code: string,
  ): Promise<{ user: any; sessionCookie: SessionCookie }> {
    const tokens = await exchangeCodeForTokens(code);

    if (!tokens.access_token) {
      throw new Error('No access token received from OAuth provider');
    }

    const userProfile = await this.getUserProfile(tokens);
    const user = await this.upsertUser(userProfile, tokens);

    // Perform initial sync in background (don't await to avoid blocking)
    this.performInitialSync(user.id, tokens.access_token, tokens.refresh_token || undefined).catch(
      (error) => {
        console.warn('Initial sync failed:', error);
      },
    );

    const sessionCookie: SessionCookie = {
      email: user.email,
      name: user.name || '',
      accessToken: tokens.access_token,
      refreshToken: tokens.refresh_token || undefined,
      userId: user.id,
    };

    return { user, sessionCookie };
  }

  /**
   * Extracts user profile from OAuth tokens
   */
  private static async getUserProfile(tokens: any): Promise<UserProfile> {
    if (tokens.id_token) {
      return this.getUserProfileFromIdToken(tokens.id_token);
    }

    if (!tokens.access_token) {
      throw new Error('No access token available for user profile retrieval');
    }

    return this.getUserProfileFromAccessToken(tokens.access_token);
  }

  /**
   * Gets user profile from ID token
   */
  private static async getUserProfileFromIdToken(idToken: string): Promise<UserProfile> {
    const client = getOAuthClient();
    const ticket = await client.verifyIdToken({
      idToken,
      audience: config.GOOGLE_CLIENT_ID,
    });

    const payload = ticket.getPayload();
    if (!payload) {
      throw new Error('Invalid ID token payload');
    }

    return {
      email: payload.email || '',
      name: payload.name || '',
      googleId: payload.sub || '',
    };
  }

  /**
   * Gets user profile from access token
   */
  private static async getUserProfileFromAccessToken(accessToken: string): Promise<UserProfile> {
    const response = await axios.get(config.GOOGLE_CLIENT_INFO_ENDPOINT, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });

    return {
      email: response.data.email,
      name: response.data.name,
      googleId: response.data.id,
    };
  }

  /**
   * Creates or updates user in database
   */
  private static async upsertUser(profile: UserProfile, tokens: any) {
    const accessToken = tokens.access_token!; // We've already validated this exists
    const refreshToken = tokens.refresh_token || '';
    const tokenExpiry = tokens.expiry_date ? new Date(tokens.expiry_date) : null;

    return prisma.user.upsert({
      where: { googleId: profile.googleId },
      update: {
        email: profile.email,
        name: profile.name,
        accessToken,
        refreshToken,
        tokenExpiry,
      },
      create: {
        email: profile.email,
        name: profile.name,
        googleId: profile.googleId,
        accessToken,
        refreshToken,
        tokenExpiry,
      },
    });
  }

  /**
   * Performs initial event sync for new user
   */
  private static async performInitialSync(
    userId: string,
    accessToken: string,
    refreshToken?: string,
  ): Promise<void> {
    await syncUserEvents(userId, accessToken, refreshToken);
  }

  /**
   * Validates and parses session cookie
   */
  static parseSessionCookie(cookieValue: string): SessionCookie {
    try {
      const session = JSON.parse(cookieValue) as SessionCookie;

      if (!session?.accessToken || !session?.userId) {
        throw new Error('Invalid session data');
      }

      return session;
    } catch (error) {
      throw new Error('Invalid session cookie');
    }
  }

  /**
   * Gets user info from session for /me endpoint
   */
  static getUserFromSession(session: SessionCookie) {
    return {
      authenticated: true,
      user: {
        email: session.email,
        name: session.name,
      },
    };
  }
}
