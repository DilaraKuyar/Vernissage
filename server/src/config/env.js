// Loads and exports environment variables for the server
import dotenv from 'dotenv';

dotenv.config();

const nodeEnv = process.env.NODE_ENV || 'development';

// JWT_SECRET signs every login token. If it is weak or public, anyone can make an admin token.
const MIN_JWT_SECRET_LENGTH = 32;
// The example value in server/.env.example is public, so it must never be used
const JWT_SECRET_PLACEHOLDER = '64_karakterlik_rastgele_gizli_anahtar';
// Only for tests (NODE_ENV=test), so "npm test" works without a real secret
const TEST_JWT_SECRET = 'test_only_jwt_secret_never_use_this_outside_tests';
const DEFAULT_CLIENT_ORIGIN = 'http://localhost:5173';

// CLIENT_ORIGIN can list several addresses separated by commas, e.g. the laptop and a phone on the same
// Wi-Fi, or Vercel's main and preview addresses: "http://localhost:5173,http://192.168.1.36:5173".
// Spaces and a trailing "/" are ignored, because the browser's Origin header never has them.
export function parseClientOrigins(value) {
  const origins = (value || '')
    .split(',')
    .map((origin) => origin.trim().replace(/\/+$/, ''))
    .filter(Boolean);
  return origins.length > 0 ? origins : [DEFAULT_CLIENT_ORIGIN];
}

export const env = {
  port: Number(process.env.PORT) || 5000,
  mongodbUri: process.env.MONGODB_URI || '',
  jwtSecret: process.env.JWT_SECRET || (nodeEnv === 'test' ? TEST_JWT_SECRET : ''),
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  clientOrigins: parseClientOrigins(process.env.CLIENT_ORIGIN),
  nodeEnv,
  // Optional real email delivery (set EITHER RESEND_API_KEY or SMTP_* in server/.env / Render)
  resendApiKey: (process.env.RESEND_API_KEY || '').trim(),
  smtpHost: (process.env.SMTP_HOST || '').trim(),
  smtpPort: Number(process.env.SMTP_PORT) || 587,
  smtpUser: (process.env.SMTP_USER || '').trim(),
  smtpPass: (process.env.SMTP_PASS || '').trim(),
  emailFrom: (process.env.EMAIL_FROM || '').trim(),
};

// Called when the server starts. Throws if JWT_SECRET is missing, too short or the example value.
export function checkJwtSecret() {
  if (env.nodeEnv === 'test') return;

  const secret = process.env.JWT_SECRET;
  let problem = null;
  if (!secret) {
    problem = 'JWT_SECRET is not set';
  } else if (secret === JWT_SECRET_PLACEHOLDER) {
    problem = 'JWT_SECRET is still the example value from .env.example';
  } else if (secret.length < MIN_JWT_SECRET_LENGTH) {
    problem = `JWT_SECRET is too short (${secret.length} characters, at least ${MIN_JWT_SECRET_LENGTH} needed)`;
  }

  if (problem) {
    throw new Error(
      `${problem}. Set it to a random string of at least ${MIN_JWT_SECRET_LENGTH} characters ` +
        "in server/.env (on Render: the service's Environment settings). Generate one with:\n" +
        `  node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`
    );
  }
}
