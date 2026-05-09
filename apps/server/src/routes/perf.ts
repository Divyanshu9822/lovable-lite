import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import { env } from '../env.ts';

const router = express.Router();

if (!fs.existsSync(env.LOG_DIR)) {
  fs.mkdirSync(env.LOG_DIR, { recursive: true });
}
const LOG_FILE = path.join(env.LOG_DIR, 'performance.log');

router.post('/log', (req, res) => {
  try {
    const { message } = (req.body ?? {}) as { message?: string };
    if (typeof message !== 'string') {
      return res.status(400).json({ error: 'message is required' });
    }
    const entry = `[${new Date().toISOString()}] ${message}\n`;
    fs.appendFileSync(LOG_FILE, entry);
    res.json({ ok: true });
  } catch (err) {
    console.error('[perf] log failed:', err);
    res.status(500).json({
      error: 'Failed to write log',
      details: err instanceof Error ? err.message : String(err),
    });
  }
});

export default router;
