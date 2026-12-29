import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
export const ROOT = fileURLToPath(new URL('../', import.meta.url));
const envFile = path.join(ROOT, '.env');
if (existsSync(envFile)) process.loadEnvFile(envFile);
export function settings(env = process.env) {
  const prod = env.NODE_ENV === 'production';
  const port = Number(env.PORT || 3000);
  const origin = new URL(env.APP_URL || 'http://127.0.0.1:' + port).origin;
  const host = env.HOST || '127.0.0.1';
  const manual = env.BILLING_MODE === 'manual';
  const mailKey = env.RESEND_API_KEY || '';
  const from = env.MAIL_FROM || '';
  const checkoutHost = env.CHECKOUT_HOST || '';
  if (!['manual', 'sandbox'].includes(env.BILLING_MODE || 'sandbox'))
    throw Error('Set BILLING_MODE to manual or sandbox.');
  if (!!mailKey !== !!from)
    throw Error('Provide both RESEND_API_KEY and MAIL_FROM, or leave both blank.');
  if (manual && (!checkoutHost || !mailKey))
    throw Error('Manual checkout needs CHECKOUT_HOST and a configured email sender.');
  if (prod && env.ACADEMIC !== '1' && (!manual || !origin.startsWith('https://') || !mailKey))
    throw Error('Production requires HTTPS APP_URL, manual checkout and a verified mail sender.');
  const db = {
    host: env.DB_HOST || '127.0.0.1',
    port: Number(env.DB_PORT || 3306),
    database: env.DB_NAME || 'edusync_lms',
    user: env.DB_USER || 'edusync_app',
    password:
      env.DB_PASSWORD ??
      (env.DB_PASSWORD_BASE64 ? Buffer.from(env.DB_PASSWORD_BASE64, 'base64').toString('utf8') : ''),
    ca: env.DB_SSL_CA || '',
    key: env.DB_SERVER_KEY || '',
    keyFile: env.DB_SERVER_KEY_FILE || '',
  };
  if (prod && (!db.password || db.user === 'root'))
    throw Error('Use a dedicated MySQL user with a password in production.');
  return { academic:env.ACADEMIC==='1', prod, port, origin, host, manual, mailKey, from, checkoutHost, db };
}
