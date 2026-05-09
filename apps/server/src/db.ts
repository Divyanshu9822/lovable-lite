import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import Database from 'better-sqlite3';
import { env } from './env.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const MIGRATIONS_DIR = path.resolve(__dirname, '..', 'migrations');

if (!fs.existsSync(env.DATA_DIR)) {
  fs.mkdirSync(env.DATA_DIR, { recursive: true });
}

export const DATA_PROJECTS_DIR = path.join(env.DATA_DIR, 'projects');
if (!fs.existsSync(DATA_PROJECTS_DIR)) {
  fs.mkdirSync(DATA_PROJECTS_DIR, { recursive: true });
}

export const db = new Database(path.join(env.DATA_DIR, 'onyx.db'));
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

interface MigrationRow {
  name: string;
}

function ensureMigrationsTable(): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS _migrations (
      name       TEXT PRIMARY KEY,
      applied_at TEXT NOT NULL
    );
  `);
}

export function runMigrations(): void {
  ensureMigrationsTable();

  const applied = new Set(
    db
      .prepare('SELECT name FROM _migrations')
      .all()
      .map((row) => (row as MigrationRow).name)
  );

  const files = fs
    .readdirSync(MIGRATIONS_DIR)
    .filter((f) => f.endsWith('.sql'))
    .sort();

  const insertApplied = db.prepare('INSERT INTO _migrations (name, applied_at) VALUES (?, ?)');

  const pending = files.filter((f) => !applied.has(f));
  if (pending.length === 0) {
    console.log('[db] schema up to date');
    return;
  }

  for (const file of pending) {
    const sql = fs.readFileSync(path.join(MIGRATIONS_DIR, file), 'utf8');
    const apply = db.transaction(() => {
      db.exec(sql);
      insertApplied.run(file, new Date().toISOString());
    });
    apply();
    console.log(`[db] applied migration ${file}`);
  }
}
