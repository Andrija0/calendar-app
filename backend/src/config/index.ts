import { z } from 'zod';

// Environment validation schema
const envSchema = z.object({
  PORT: z.preprocess(
    (val) => val || '4000',
    z.string().regex(/^\d+$/, 'PORT must be a number').transform(Number),
  ),
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  FRONTEND_URL: z.string().url('FRONTEND_URL must be a valid URL').default('http://localhost:5173'),
  SESSION_SECRET: z.string().min(1, 'SESSION_SECRET is required'),
  GOOGLE_CLIENT_ID: z.string().min(1, 'GOOGLE_CLIENT_ID is required'),
  GOOGLE_CLIENT_SECRET: z.string().min(1, 'GOOGLE_CLIENT_SECRET is required'),
  GOOGLE_REDIRECT_URI: z.string().url('GOOGLE_REDIRECT_URI must be a valid URL'),
  GOOGLE_CALENDAR_PRIMARY_ID: z.string().default('primary'),
  DATABASE_URL: z.string().url('DATABASE_URL must be a valid URL'),
});

// Validate environment variables
function validateConfig() {
  try {
    return envSchema.parse(process.env);
  } catch (error) {
    if (error instanceof z.ZodError) {
      const missingVars = error.issues
        .map((err: z.ZodIssue) => `${err.path.join('.')}: ${err.message}`)
        .join('\n');
      throw new Error(`Environment validation failed:\n${missingVars}`);
    }
    throw error;
  }
}

const validatedEnv = validateConfig();

export const config = {
  // Server configuration
  PORT: validatedEnv.PORT,
  NODE_ENV: validatedEnv.NODE_ENV,

  // Frontend configuration
  FRONTEND_URL: validatedEnv.FRONTEND_URL,

  // Session configuration
  SESSION_SECRET: validatedEnv.SESSION_SECRET,

  // Google OAuth configuration
  GOOGLE_CLIENT_ID: validatedEnv.GOOGLE_CLIENT_ID,
  GOOGLE_CLIENT_SECRET: validatedEnv.GOOGLE_CLIENT_SECRET,
  GOOGLE_REDIRECT_URI: validatedEnv.GOOGLE_REDIRECT_URI,
  GOOGLE_CLIENT_INFO_ENDPOINT: 'https://www.googleapis.com/oauth2/v2/userinfo',
  GOOGLE_CALENDAR_PRIMARY_ID: validatedEnv.GOOGLE_CALENDAR_PRIMARY_ID,

  // Database configuration
  DATABASE_URL: validatedEnv.DATABASE_URL,

  // Application constants
  DEFAULT_SYNC_MONTHS: 3 as const,
  DEFAULT_EVENT_RANGE_DAYS: 7 as const,
} as const;

export default config;
