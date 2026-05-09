import fs from 'node:fs';
import path from 'node:path';
import type { Project, ProjectFiles, ProjectSummary, SiteMap } from '@onyx/shared';
import { db, DATA_PROJECTS_DIR } from '../db.ts';

interface ProjectRow {
  id: string;
  prompt: string;
  plan: string | null;
  storage_folder: string | null;
  created_at: string;
  updated_at: string;
}

const projectFolder = (id: string) => path.join(DATA_PROJECTS_DIR, id);

function rowToProject(row: ProjectRow | undefined): Project | null {
  if (!row) return null;
  return {
    id: row.id,
    prompt: row.prompt,
    plan: row.plan ? (JSON.parse(row.plan) as SiteMap) : undefined,
    storage_folder: row.storage_folder ?? undefined,
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

export function listProjects(): ProjectSummary[] {
  return db
    .prepare('SELECT id, prompt, created_at FROM projects ORDER BY created_at DESC')
    .all() as ProjectSummary[];
}

export function getProject(id: string): Project | null {
  const row = db.prepare('SELECT * FROM projects WHERE id = ?').get(id) as ProjectRow | undefined;
  return rowToProject(row);
}

export function createEmptyProject(prompt: string): Project {
  const now = new Date().toISOString();
  const id = crypto.randomUUID();
  db.prepare(
    `INSERT INTO projects (id, prompt, plan, storage_folder, created_at, updated_at)
     VALUES (?, ?, NULL, NULL, ?, ?)`
  ).run(id, prompt, now, now);
  return getProject(id)!;
}

export function createProjectWithFiles(
  prompt: string,
  files: ProjectFiles,
  siteMap?: SiteMap
): Project {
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
    throw err;
  }
  return getProject(id)!;
}

export function updateProject(id: string, files?: ProjectFiles, siteMap?: SiteMap): Project | null {
  if (!getProject(id)) return null;

  if (files) writeProjectFiles(id, files);

  const now = new Date().toISOString();
  db.prepare(
    `UPDATE projects
     SET plan = COALESCE(?, plan),
         storage_folder = COALESCE(?, storage_folder),
         updated_at = ?
     WHERE id = ?`
  ).run(siteMap ? JSON.stringify(siteMap) : null, files ? id : null, now, id);

  return getProject(id);
}

export function updateProjectFile(id: string, fileName: string, content: string): boolean {
  if (!getProject(id)) return false;
  const dir = projectFolder(id);
  if (!fs.existsSync(dir)) return false;
  fs.writeFileSync(path.join(dir, fileName), content, 'utf8');
  db.prepare('UPDATE projects SET updated_at = ? WHERE id = ?').run(new Date().toISOString(), id);
  return true;
}

export function deleteProject(id: string): void {
  deleteProjectFolder(id);
  db.prepare('DELETE FROM projects WHERE id = ?').run(id);
}

export function readProjectFiles(id: string): ProjectFiles | null {
  const dir = projectFolder(id);
  if (!fs.existsSync(dir)) return null;

  const css = fs.existsSync(path.join(dir, 'style.css'))
    ? fs.readFileSync(path.join(dir, 'style.css'), 'utf8')
    : '';
  const js = fs.existsSync(path.join(dir, 'script.js'))
    ? fs.readFileSync(path.join(dir, 'script.js'), 'utf8')
    : '';

  const pages: Record<string, string> = {};
  for (const entry of fs.readdirSync(dir)) {
    if (entry.endsWith('.html')) {
      pages[entry] = fs.readFileSync(path.join(dir, entry), 'utf8');
    }
  }

  return { css, js, pages };
}

function writeProjectFiles(id: string, files: ProjectFiles): void {
  const dir = projectFolder(id);
  fs.mkdirSync(dir, { recursive: true });

  // Wipe existing html files so deletions/renames are reflected.
  for (const entry of fs.readdirSync(dir)) {
    if (entry.endsWith('.html')) fs.unlinkSync(path.join(dir, entry));
  }

  fs.writeFileSync(path.join(dir, 'style.css'), files.css ?? '', 'utf8');
  fs.writeFileSync(path.join(dir, 'script.js'), files.js ?? '', 'utf8');

  for (const [name, content] of Object.entries(files.pages ?? {})) {
    fs.writeFileSync(path.join(dir, name), content, 'utf8');
  }
}

function deleteProjectFolder(id: string): void {
  const dir = projectFolder(id);
  if (fs.existsSync(dir)) fs.rmSync(dir, { recursive: true, force: true });
}
