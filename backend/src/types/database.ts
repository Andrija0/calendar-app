export interface User {
  id: string;
  email: string;
  name: string | null;
  googleId: string;
  accessToken: string;
  refreshToken: string;
  tokenExpiry: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface Event {
  id: string;
  googleEventId: string | null;
  userId: string;
  title: string;
  start: Date;
  end: Date;
  createdAt: Date;
  updatedAt: Date;
}
