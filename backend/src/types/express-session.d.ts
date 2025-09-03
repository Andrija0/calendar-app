import type { SessionCookie } from './session.js';

declare module 'express-serve-static-core' {
  interface Request {
    session?: SessionCookie;
  }
}
