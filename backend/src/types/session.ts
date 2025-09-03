export interface SessionCookie {
  email: string;
  name: string;
  accessToken: string;
  refreshToken?: string;
  userId: string;
}
