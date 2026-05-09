import fs from 'node:fs';
import path from 'node:path';
import type {
  Message,
  MessageRole,
  Project,
  ProjectFiles,
  ProjectSummary,
  SiteMap,
  Version,
} from '@onyx/shared';
import { db, DATA_PROJECTS_DIR } from '../db.ts';

interface ProjectRow {
  id: string;
  name: string | null;
  head_version_id: string | null;
  created_at: string;
  updated_at: string;
}

interface ProjectSummaryRow extends ProjectRow {
  first_prompt: string | null;
}

interface MessageRow {
  id: string;
  project_id: string;
  role: MessageRole;
  content: string;
  metadata: string | null;
  created_at: string;
}

interface VersionRow {
  id: string;
  project_id: string;
  parent_version_id: string | null;
  label: string | null;
  plan: string;
  message_id: string | null;
  created_at: string;
}

const projectDir = (id: string) => path.join(DATA_PROJECTS_DIR, id);
const versionDir = (projectId: string, versionId: string) =>
  path.join(projectDir(projectId), 'versions', versionId);

function rowToProject(row: ProjectRow | undefined): Project | null {
  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    head_version_id: row.head_version_id,
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

function rowToMessage(row: MessageRow): Message {
  return {
    id: row.id,
    project_id: row.project_id,
    role: row.role,
    content: row.content,
    metadata: row.metadata ? (JSON.parse(row.metadata) as Record<string, unknown>) : null,
    created_at: row.created_at,
  };
}

function rowToVersion(row: VersionRow): Version {
  return {
    id: row.id,
    project_id: row.project_id,
    parent_version_id: row.parent_version_id,
    label: row.label,
    plan: JSON.parse(row.plan) as SiteMap,
    message_id: row.message_id,
    created_at: row.created_at,
  };
}

function isUnsafeFilename(name: string): boolean {
  return name.includes('/') || name.includes('\\') || name.includes('..') || name.startsWith('.');
}

// ============================================================================
// Projects
// ============================================================================

export function listProjects(): ProjectSummary[] {
  const rows = db
    .prepare(
      `SELECT p.*,
              (SELECT content FROM messages
               WHERE project_id = p.id AND role = 'user'
               ORDER BY created_at LIMIT 1) AS first_prompt
       FROM projects p
       ORDER BY p.created_at DESC`
    )
    .all() as ProjectSummaryRow[];
  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    head_version_id: row.head_version_id,
    created_at: row.created_at,
    updated_at: row.updated_at,
    first_prompt: row.first_prompt,
  }));
}

export function getProject(id: string): Project | null {
  const row = db.prepare('SELECT * FROM projects WHERE id = ?').get(id) as ProjectRow | undefined;
  return rowToProject(row);
}

/** Creates an empty project + the user's first message in one transaction. */
export function createProject(prompt: string): { project: Project; firstMessage: Message } {
  const now = new Date().toISOString();
  const projectId = crypto.randomUUID();
  const messageId = crypto.randomUUID();

  const tx = db.transaction(() => {
    db.prepare(
      `INSERT INTO projects (id, name, head_version_id, created_at, updated_at)
       VALUES (?, NULL, NULL, ?, ?)`
    ).run(projectId, now, now);

    db.prepare(
      `INSERT INTO messages (id, project_id, role, content, metadata, created_at)
       VALUES (?, ?, 'user', ?, NULL, ?)`
    ).run(messageId, projectId, prompt, now);
  });
  tx();

  return {
    project: getProject(projectId)!,
    firstMessage: getMessage(messageId)!,
  };
}

export function deleteProject(id: string): void {
  // ON DELETE CASCADE handles messages + versions; remove the file tree too.
  const dir = projectDir(id);
  if (fs.existsSync(dir)) fs.rmSync(dir, { recursive: true, force: true });
  db.prepare('DELETE FROM projects WHERE id = ?').run(id);
}

function setHead(projectId: string, versionId: string): void {
  db.prepare(`UPDATE projects SET head_version_id = ?, updated_at = ? WHERE id = ?`).run(
    versionId,
    new Date().toISOString(),
    projectId
  );
}

// ============================================================================
// Messages
// ============================================================================

export function listMessages(projectId: string): Message[] {
  const rows = db
    .prepare('SELECT * FROM messages WHERE project_id = ? ORDER BY created_at, id')
    .all(projectId) as MessageRow[];
  return rows.map(rowToMessage);
}

export function getMessage(id: string): Message | null {
  const row = db.prepare('SELECT * FROM messages WHERE id = ?').get(id) as MessageRow | undefined;
  return row ? rowToMessage(row) : null;
}

export function appendMessage(
  projectId: string,
  role: MessageRole,
  content: string,
  metadata?: Record<string, unknown>
): Message | null {
  if (!getProject(projectId)) return null;
  const now = new Date().toISOString();
  const id = crypto.randomUUID();
  db.prepare(
    `INSERT INTO messages (id, project_id, role, content, metadata, created_at)
     VALUES (?, ?, ?, ?, ?, ?)`
  ).run(id, projectId, role, content, metadata ? JSON.stringify(metadata) : null, now);
  db.prepare('UPDATE projects SET updated_at = ? WHERE id = ?').run(now, projectId);
  return getMessage(id);
}

// ============================================================================
// Versions + files
// ============================================================================

export function getCurrentVersion(projectId: string): Version | null {
  const project = getProject(projectId);
  if (!project?.head_version_id) return null;
  const row = db.prepare('SELECT * FROM versions WHERE id = ?').get(project.head_version_id) as
    | VersionRow
    | undefined;
  return row ? rowToVersion(row) : null;
}

export function getCurrentFiles(projectId: string): ProjectFiles | null {
  const version = getCurrentVersion(projectId);
  if (!version) return null;
  return readVersionFiles(projectId, version.id);
}

export function createVersion(args: {
  projectId: string;
  plan: SiteMap;
  files: ProjectFiles;
  parentVersionId?: string | null;
  label?: string | null;
  messageId?: string | null;
}): Version | null {
  if (!getProject(args.projectId)) return null;

  const now = new Date().toISOString();
  const versionId = crypto.randomUUID();

  // Write files BEFORE recording the row, so a half-written FS state never
  // gets pointed to as "current". On failure, nothing is committed.
  writeVersionFiles(args.projectId, versionId, args.files);

  const tx = db.transaction(() => {
    db.prepare(
      `INSERT INTO versions
         (id, project_id, parent_version_id, label, plan, message_id, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    ).run(
      versionId,
      args.projectId,
      args.parentVersionId ?? null,
      args.label ?? null,
      JSON.stringify(args.plan),
      args.messageId ?? null,
      now
    );
    setHead(args.projectId, versionId);
  });

  try {
    tx();
  } catch (err) {
    // Roll back the files we wrote.
    fs.rmSync(versionDir(args.projectId, versionId), { recursive: true, force: true });
    throw err;
  }

  const row = db.prepare('SELECT * FROM versions WHERE id = ?').get(versionId) as VersionRow;
  return rowToVersion(row);
}

/** Mutates the current version's files in place — used by the in-app file editor. */
export function updateFileInCurrentVersion(
  projectId: string,
  fileName: string,
  content: string
): boolean {
  if (isUnsafeFilename(fileName)) return false;
  const version = getCurrentVersion(projectId);
  if (!version) return false;

  const dir = versionDir(projectId, version.id);
  if (!fs.existsSync(dir)) return false;

  fs.writeFileSync(path.join(dir, fileName), content, 'utf8');
  db.prepare('UPDATE projects SET updated_at = ? WHERE id = ?').run(
    new Date().toISOString(),
    projectId
  );
  return true;
}

function readVersionFiles(projectId: string, versionId: string): ProjectFiles | null {
  const dir = versionDir(projectId, versionId);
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

function writeVersionFiles(projectId: string, versionId: string, files: ProjectFiles): void {
  const dir = versionDir(projectId, versionId);
  fs.mkdirSync(dir, { recursive: true });

  fs.writeFileSync(path.join(dir, 'style.css'), files.css ?? '', 'utf8');
  fs.writeFileSync(path.join(dir, 'script.js'), files.js ?? '', 'utf8');

  for (const [name, content] of Object.entries(files.pages ?? {})) {
    if (isUnsafeFilename(name)) {
      throw new Error(`Unsafe filename in files.pages: ${name}`);
    }
    fs.writeFileSync(path.join(dir, name), content, 'utf8');
  }
}
