import mysql from 'mysql2/promise';
import { readFileSync } from 'node:fs';
import { connectionOptions } from '../server/db.js';

// Multi-statement SQL is limited to this local, trusted Workbench file.
// Runtime queries never enable this option.
export async function installSchema(cfg, { fresh = false } = {}) {
  const options = connectionOptions(cfg);
  const name = options.database;
  delete options.database;
  const conn = await mysql.createConnection({ ...options, multipleStatements: true });
  try {
    if (fresh)
      await conn.query(
        'CREATE DATABASE `' + name + '` CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci',
      );
    const sql = readFileSync(new URL('../database/EduSync-Workbench.sql', import.meta.url), 'utf8');
    await conn.query(sql.replaceAll('edusync_lms', name));
  } finally {
    await conn.end();
  }
}
