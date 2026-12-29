import { temporaryDatabase } from '../tests/temporary-db.js';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
const { config, cleanup } = await temporaryDatabase();
try {
  const child = spawn(process.execPath, ['server/index.js'], {
    stdio: 'inherit',
    env: {
      ...process.env,
      DB_NAME: config.database,
      DB_USER: config.user,
      DB_PASSWORD: config.password,
      DB_HOST: config.host,
      DB_PORT: String(config.port),
      DB_SSL_CA: config.ca,
      DB_SERVER_KEY: config.key,
      DB_SERVER_KEY_FILE: config.keyFile,
      DB_PASSWORD_BASE64: '',
      RESEND_API_KEY: '',
      MAIL_FROM: '',
      BILLING_MODE: 'sandbox',
    },
  });
  for (const signal of ['SIGTERM', 'SIGINT']) process.once(signal, () => child.kill(signal));
  const [code] = await once(child, 'exit');
  process.exitCode = code || 0;
} finally {
  await cleanup();
}
