import { installSchema } from './schema.js';
import { settings } from '../server/config.js';
import { dbHint } from '../server/db.js';
try {
  const { db } = settings();
  await installSchema(db);
  console.log('MySQL schema ready in ' + db.database + '.');
} catch (e) {
  console.error(dbHint(e));
  process.exitCode = 1;
}
