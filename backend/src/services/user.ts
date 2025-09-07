import type { SessionCookie } from '../types/session.js';

export interface UserInfo {
  authenticated: boolean;
  user?: {
    email: string;
    name: string;
  };
}

export class UserService {
  /**
   * Gets user info from session for authenticated endpoints
   */
  static getUserInfoFromSession(session: SessionCookie): UserInfo {
    return {
      authenticated: true,
      user: {
        email: session.email,
        name: session.name,
      },
    };
  }
}
