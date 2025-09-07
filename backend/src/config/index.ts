export const config = {
  // Server configuration
  PORT: Number(process.env.PORT || 4000),
  NODE_ENV: process.env.NODE_ENV || 'development',

  // Frontend configuration
  FRONTEND_URL: process.env.FRONTEND_URL || 'http://localhost:5173',

  // Session configuration
  SESSION_SECRET: process.env.SESSION_SECRET || '',

  // Google OAuth configuration
  GOOGLE_CLIENT_ID: process.env.GOOGLE_CLIENT_ID || '',
  GOOGLE_CLIENT_SECRET: process.env.GOOGLE_CLIENT_SECRET || '',
  GOOGLE_REDIRECT_URI: process.env.GOOGLE_REDIRECT_URI || '',
  GOOGLE_CLIENT_INFO_ENDPOINT: 'https://www.googleapis.com/oauth2/v2/userinfo',

  // Google Calendar configuration
  GOOGLE_CALENDAR_PRIMARY_ID: process.env.GOOGLE_CALENDAR_PRIMARY_ID || 'primary',

  // Database configuration
  DATABASE_URL: process.env.DATABASE_URL || '',
};

export default config;
