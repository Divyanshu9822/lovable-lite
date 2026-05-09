import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import express from 'express';
import { db, DATA_PROJECTS_DIR } from './db.js';

const router = express.Router();

const projectFolder = (id) => path.join(DATA_PROJECTS_DIR, id);

function rowToProject(row) {
  if (!row) return null;
  return {
    id: row.id,
    prompt: row.prompt,
    plan: row.plan ? JSON.parse(row.plan) : null,
    storage_folder: row.storage_folder,
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

function readProjectFiles(id) {
  const dir = projectFolder(id);
  if (!fs.existsSync(dir)) return null;

  const css = fs.existsSync(path.join(dir, 'style.css'))
    ? fs.readFileSync(path.join(dir, 'style.css'), 'utf8')
    : '';
  const js = fs.existsSync(path.join(dir, 'script.js'))
    ? fs.readFileSync(path.join(dir, 'script.js'), 'utf8')
    : '';

  const pages = {};
  for (const entry of fs.readdirSync(dir)) {
    if (entry.endsWith('.html')) {
      pages[entry] = fs.readFileSync(path.join(dir, entry), 'utf8');
    }
  }

  return { css, js, pages };
}

function writeProjectFiles(id, files) {
  const dir = projectFolder(id);
  fs.mkdirSync(dir, { recursive: true });

  // Wipe existing html files so deletions/renames are reflected
  for (const entry of fs.readdirSync(dir)) {
    if (entry.endsWith('.html')) fs.unlinkSync(path.join(dir, entry));
  }

  fs.writeFileSync(path.join(dir, 'style.css'), files.css ?? '', 'utf8');
  fs.writeFileSync(path.join(dir, 'script.js'), files.js ?? '', 'utf8');

  for (const [name, content] of Object.entries(files.pages ?? {})) {
    fs.writeFileSync(path.join(dir, name), content, 'utf8');
  }
}

function deleteProjectFolder(id) {
  const dir = projectFolder(id);
  if (fs.existsSync(dir)) fs.rmSync(dir, { recursive: true, force: true });
}

// GET /api/projects — list all projects (summary)
router.get('/', (_req, res) => {
  const rows = db
    .prepare('SELECT id, prompt, created_at FROM projects ORDER BY created_at DESC')
    .all();
  res.json(rows);
});

// POST /api/projects — create empty project
router.post('/', (req, res) => {
  const { prompt } = req.body ?? {};
  if (typeof prompt !== 'string' || !prompt.trim()) {
    return res.status(400).json({ error: 'prompt is required' });
  }

  const now = new Date().toISOString();
  const id = crypto.randomUUID();
  db.prepare(
    `INSERT INTO projects (id, prompt, plan, storage_folder, created_at, updated_at)
     VALUES (?, ?, NULL, NULL, ?, ?)`
  ).run(id, prompt, now, now);

  const row = db.prepare('SELECT * FROM projects WHERE id = ?').get(id);
  res.status(201).json(rowToProject(row));
});

// POST /api/projects/with-files — create with files + plan
router.post('/with-files', (req, res) => {
  const { prompt, files, siteMap } = req.body ?? {};
  if (typeof prompt !== 'string' || !prompt.trim()) {
    return res.status(400).json({ error: 'prompt is required' });
  }
  if (!files || typeof files !== 'object') {
    return res.status(400).json({ error: 'files is required' });
  }

  const now = new Date().toISOString();
  const id = crypto.randomUUID();
  db.prepare(
    `INSERT INTO projects (id, prompt, plan, storage_folder, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?)`
  ).run(id, prompt, siteMap ? JSON.stringify(siteMap) : null, id, now, now);

  try {
    writeProjectFiles(id, files);
  } catch (err) {
    db.prepare('DELETE FROM projects WHERE id = ?').run(id);
    deleteProjectFolder(id);
    return res.status(500).json({ error: 'Failed to write project files', details: err.message });
  }

  const row = db.prepare('SELECT * FROM projects WHERE id = ?').get(id);
  res.status(201).json(rowToProject(row));
});

// GET /api/projects/:id — single project record
router.get('/:id', (req, res) => {
  const row = db.prepare('SELECT * FROM projects WHERE id = ?').get(req.params.id);
  if (!row) return res.status(404).json({ error: 'Project not found' });
  res.json(rowToProject(row));
});

// GET /api/projects/:id/files — project files
router.get('/:id/files', (req, res) => {
  const row = db.prepare('SELECT id FROM projects WHERE id = ?').get(req.params.id);
  if (!row) return res.status(404).json({ error: 'Project not found' });

  const files = readProjectFiles(req.params.id);
  if (!files) return res.status(404).json({ error: 'Project has no stored files' });
  res.json(files);
});

// PUT /api/projects/:id — update files and/or plan
router.put('/:id', (req, res) => {
  const { files, siteMap } = req.body ?? {};
  const id = req.params.id;
  const row = db.prepare('SELECT * FROM projects WHERE id = ?').get(id);
  if (!row) return res.status(404).json({ error: 'Project not found' });

  const now = new Date().toISOString();
  if (files) {
    try {
      writeProjectFiles(id, files);
    } catch (err) {
      return res.status(500).json({ error: 'Failed to write files', details: err.message });
    }
  }

  db.prepare(
    `UPDATE projects
     SET plan = COALESCE(?, plan),
         storage_folder = COALESCE(?, storage_folder),
         updated_at = ?
     WHERE id = ?`
  ).run(siteMap ? JSON.stringify(siteMap) : null, files ? id : null, now, id);

  const updated = db.prepare('SELECT * FROM projects WHERE id = ?').get(id);
  res.json(rowToProject(updated));
});

// PUT /api/projects/:id/files/:filename — update one file
router.put('/:id/files/:filename', (req, res) => {
  const { id, filename } = req.params;
  const { content } = req.body ?? {};
  if (typeof content !== 'string') {
    return res.status(400).json({ error: 'content is required' });
  }
  if (filename.includes('/') || filename.includes('..')) {
    return res.status(400).json({ error: 'Invalid filename' });
  }

  const row = db.prepare('SELECT id FROM projects WHERE id = ?').get(id);
  if (!row) return res.status(404).json({ error: 'Project not found' });

  const dir = projectFolder(id);
  if (!fs.existsSync(dir)) return res.status(404).json({ error: 'Project has no stored files' });

  fs.writeFileSync(path.join(dir, filename), content, 'utf8');
  db.prepare('UPDATE projects SET updated_at = ? WHERE id = ?').run(new Date().toISOString(), id);
  res.json({ ok: true });
});

// DELETE /api/projects/:id
router.delete('/:id', (req, res) => {
  const id = req.params.id;
  const row = db.prepare('SELECT id FROM projects WHERE id = ?').get(id);
  if (!row) return res.json({ ok: true });

  deleteProjectFolder(id);
  db.prepare('DELETE FROM projects WHERE id = ?').run(id);
  res.json({ ok: true });
});

export default router;
