import dotenv from 'dotenv';

dotenv.config();

const requiredEnvVars = [
  'PORT',
  'JWT_SECRET',
];

const missingEnvVars = requiredEnvVars.filter(varName => !process.env[varName]);

if (missingEnvVars.length > 0) {
  console.error(`Missing required environment variables: ${missingEnvVars.join(', ')}`);
  process.exit(1);
}

if (process.env.JWT_SECRET.length < 32) {
  console.error('JWT_SECRET must be at least 32 characters long');
  process.exit(1);
}

if (!process.env.EMAIL_USER || !process.env.EMAIL_PASS) {
  console.warn('Warning: EMAIL_USER / EMAIL_PASS not set. OTP emails will not send until configured.');
}

// Database settings come only from the environment. There are no built-in
// fallbacks: a missing value should stop the server, not connect it somewhere else.
// DB_SSL: "require" (encrypt, do not verify the certificate), "verify" (encrypt and
// verify, optionally with DB_SSL_CA), or "disable". When unset, TLS is used if the
// DATABASE_URL asks for it (sslmode=require) or when NODE_ENV is production.
let dbConfig;
let urlSslMode = '';
if (process.env.DATABASE_URL) {
  const url = new URL(process.env.DATABASE_URL);
  urlSslMode = (url.searchParams.get('sslmode') || '').toLowerCase();
  dbConfig = {
    host: url.hostname,
    port: parseInt(url.port) || 5432,
    database: url.pathname.slice(1), // Remove leading slash
    user: decodeURIComponent(url.username),
    password: decodeURIComponent(url.password),
  };
} else {
  const missingDb = ['DB_HOST', 'DB_NAME', 'DB_USER', 'DB_PASSWORD'].filter((k) => !process.env[k]);
  if (missingDb.length > 0) {
    console.error(`Missing database settings: set DATABASE_URL or ${missingDb.join(', ')}`);
    process.exit(1);
  }
  dbConfig = {
    host: process.env.DB_HOST,
    port: parseInt(process.env.DB_PORT, 10) || 5432,
    database: process.env.DB_NAME,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
  };
}

const sslSetting = (process.env.DB_SSL || '').toLowerCase()
  || (['require', 'verify-ca', 'verify-full'].includes(urlSslMode) ? 'require' : '')
  || (process.env.NODE_ENV === 'production' ? 'require' : 'disable');
if (sslSetting === 'verify') {
  dbConfig.ssl = { rejectUnauthorized: true, ...(process.env.DB_SSL_CA ? { ca: process.env.DB_SSL_CA } : {}) };
} else if (sslSetting === 'require') {
  dbConfig.ssl = { rejectUnauthorized: false };
}

const config = {
  port: parseInt(process.env.PORT, 10) || 5000,
  nodeEnv: process.env.NODE_ENV || 'development',
  isProduction: process.env.NODE_ENV === 'production',
  db: dbConfig,
  jwt: {
    secret: process.env.JWT_SECRET,
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
    issuer: 'umucocore-api',
    audience: 'umucocore',
    algorithm: 'HS256',
  },
  email: {
    host: process.env.EMAIL_HOST || 'smtp.gmail.com',
    port: parseInt(process.env.EMAIL_PORT, 10) || 587,
    user: (process.env.EMAIL_USER || '').trim(),
    pass: (process.env.EMAIL_PASS || '').trim(),
    from: process.env.EMAIL_FROM || process.env.EMAIL_USER || '',
  },
  google: {
    clientId: process.env.GOOGLE_CLIENT_ID || '',
    clientSecret: process.env.GOOGLE_CLIENT_SECRET || ''
  }
};

export default config;
