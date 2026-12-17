import 'dotenv/config';

export const demoDatabasePattern = /^pathways_demo_[0-9a-f]{24}$/;
const demoEnabled = process.env.PATHWAYS_FYP_DEMO === '1';
if (process.env.VERCEL && ['DB_HOST', 'DB_USER', 'DB_NAME', 'DB_PASS', 'JWT_SECRET'].some(name => !process.env[name])) {
  throw new Error('Configure the hosted database and JWT secret for this deployment.');
}
if (demoEnabled && !demoDatabasePattern.test(process.env.DB_NAME || '')) {
  throw new Error('FYP demonstration requires an isolated demo database.');
}
const demoLearnerId = demoEnabled ? Number(process.env.PATHWAYS_DEMO_LEARNER_ID) : null;
if (demoEnabled && (!Number.isSafeInteger(demoLearnerId) || demoLearnerId < 1)) {
  throw new Error('FYP demonstration requires a dedicated learner account.');
}

export const config = {
  demoLearnerId,
  demoOrigin: process.env.PATHWAYS_DEMO_ORIGIN ? new URL(process.env.PATHWAYS_DEMO_ORIGIN).origin : '',
  adminOrigin: process.env.PATHWAYS_ADMIN_ORIGIN ? new URL(process.env.PATHWAYS_ADMIN_ORIGIN).origin : '',
  demoHandoffSecret: process.env.PATHWAYS_DEMO_HANDOFF_SECRET || '',
  port: parseInt(process.env.PORT || '3001', 10),
  db: {
    host: process.env.DB_HOST || '127.0.0.1',
    port: parseInt(process.env.DB_PORT || '3306', 10),
    user: process.env.DB_USER || 'appuser',
    password: process.env.DB_PASS ?? 'apppass123',
    database: process.env.DB_NAME || 'progression_db',
    waitForConnections: true,
    connectionLimit: process.env.VERCEL ? 3 : 10,
    ...(process.env.DB_TLS === '1' && { ssl: { rejectUnauthorized: true, verifyIdentity: true } }),
    multipleStatements: true
  },
  jwt: {
    secret: process.env.JWT_SECRET || 'dev-secret-change-me',
    expiresIn: process.env.JWT_EXPIRES_IN || '7d'
  },
  email: {
    host: demoEnabled ? '' : process.env.SMTP_HOST || '',
    port: parseInt(process.env.SMTP_PORT || '587', 10),
    user: process.env.SMTP_USER || '',
    pass: process.env.SMTP_PASS || '',
    from: process.env.EMAIL_FROM || 'Pathways Progression System <no-reply@pathways.local>'
  },
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',
  inactivityDays: parseInt(process.env.INACTIVITY_DAYS || '3', 10)
};
