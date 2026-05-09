import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Walk up from apps/server/src/ to the monorepo root.
const REPO_ROOT = path.resolve(__dirname, '../../..');

// Best-effort .env load without adding a dotenv dependency.
// Keeps process.env precedence; only fills in keys that aren't already set.
function loadDotEnv(filePath: string): void {
  if (!fs.existsSync(filePath)) return;
  const content = fs.readFileSync(filePath, 'utf8');
  for (const rawLine of content.split('\n')) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eq = line.indexOf('=');
    if (eq <= 0) continue;
    const key = line.slice(0, eq).trim();
    if (process.env[key] !== undefined) continue;
    let value = line.slice(eq + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    process.env[key] = value;
  }
}

loadDotEnv(path.join(REPO_ROOT, '.env'));

export const env = {
  PORT: Number(process.env.PORT ?? 5001),
  DATA_DIR: process.env.DATA_DIR ?? path.join(REPO_ROOT, 'data'),
  GENERATED_SITE_DIR: process.env.GENERATED_SITE_DIR ?? path.join(REPO_ROOT, 'generated_site'),
  LOG_DIR: process.env.LOG_DIR ?? path.join(REPO_ROOT, 'logs'),
  GEMINI_API_KEY: process.env.GEMINI_API_KEY ?? process.env.VITE_GEMINI_API_KEY ?? '',
  REPO_ROOT,
};
