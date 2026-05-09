import express from 'express';
import { env } from './env.ts';
import { runMigrations } from './db.ts';
import { ensureSettings } from './services/settingsStore.ts';
import projectsRouter from './routes/projects.ts';
import llmRouter from './routes/llm.ts';
import settingsRouter from './routes/settings.ts';
import {
  apiRouter as previewApiRouter,
  staticRouter as previewStaticRouter,
  bootPreview,
} from './routes/preview.ts';

const app = express();

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Permissive CORS for local dev — fine for a single-user local app.
app.use((_req, res, next) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  next();
});
app.options('*', (_req, res) => res.sendStatus(200));

app.use('/api/projects', projectsRouter);
app.use('/api/llm', llmRouter);
app.use('/api/settings', settingsRouter);
app.use('/api', previewApiRouter); // legacy /api/generate-site

// Preview static + clean URL routing (also serves '/').
app.use(previewStaticRouter);

app.listen(env.PORT, () => {
  console.log(`Server running on http://localhost:${env.PORT}`);
  console.log(`Generated site dir: ${env.GENERATED_SITE_DIR}`);
  console.log(`Data dir: ${env.DATA_DIR}`);
  bootPreview();
  runMigrations();
  ensureSettings();
});

process.on('SIGINT', () => {
  console.log('\nShutting down server...');
  process.exit(0);
});
