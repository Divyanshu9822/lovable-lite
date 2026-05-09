import express from 'express';
import type {
  AppendMessageRequest,
  CreateProjectRequest,
  CreateProjectResponse,
  CreateVersionRequest,
  UpdateProjectFileRequest,
} from '@onyx/shared';
import {
  appendMessage,
  createProject,
  createVersion,
  deleteProject,
  getCurrentFiles,
  getCurrentVersion,
  getProject,
  listMessages,
  listProjects,
  updateFileInCurrentVersion,
} from '../services/projectStore.ts';

const router = express.Router();

// --------------------------------------------------------------------------
// Projects
// --------------------------------------------------------------------------

router.get('/', (_req, res) => {
  res.json(listProjects());
});

router.post('/', (req, res) => {
  const { prompt } = (req.body ?? {}) as CreateProjectRequest;
  if (typeof prompt !== 'string' || !prompt.trim()) {
    return res.status(400).json({ error: 'prompt is required' });
  }
  const result = createProject(prompt.trim());
  res.status(201).json(result satisfies CreateProjectResponse);
});

router.get('/:id', (req, res) => {
  const project = getProject(req.params.id);
  if (!project) return res.status(404).json({ error: 'Project not found' });
  res.json(project);
});

router.delete('/:id', (req, res) => {
  deleteProject(req.params.id);
  res.json({ ok: true });
});

// --------------------------------------------------------------------------
// Messages
// --------------------------------------------------------------------------

router.get('/:id/messages', (req, res) => {
  if (!getProject(req.params.id)) {
    return res.status(404).json({ error: 'Project not found' });
  }
  res.json(listMessages(req.params.id));
});

router.post('/:id/messages', (req, res) => {
  const { role, content, metadata } = (req.body ?? {}) as AppendMessageRequest;
  if (role !== 'user' && role !== 'assistant') {
    return res.status(400).json({ error: "role must be 'user' or 'assistant'" });
  }
  if (typeof content !== 'string' || !content) {
    return res.status(400).json({ error: 'content is required' });
  }
  const message = appendMessage(req.params.id, role, content, metadata);
  if (!message) return res.status(404).json({ error: 'Project not found' });
  res.status(201).json(message);
});

// --------------------------------------------------------------------------
// Files (resolves the current head version)
// --------------------------------------------------------------------------

router.get('/:id/files', (req, res) => {
  if (!getProject(req.params.id)) {
    return res.status(404).json({ error: 'Project not found' });
  }
  const files = getCurrentFiles(req.params.id);
  if (!files) return res.status(404).json({ error: 'Project has no current version' });
  res.json(files);
});

// Returns the project's current version row (plan + metadata) without files.
router.get('/:id/version', (req, res) => {
  if (!getProject(req.params.id)) {
    return res.status(404).json({ error: 'Project not found' });
  }
  const version = getCurrentVersion(req.params.id);
  if (!version) return res.status(404).json({ error: 'Project has no current version' });
  res.json(version);
});

router.put('/:id/files/:filename', (req, res) => {
  const { content } = (req.body ?? {}) as UpdateProjectFileRequest;
  if (typeof content !== 'string') {
    return res.status(400).json({ error: 'content is required' });
  }
  const ok = updateFileInCurrentVersion(req.params.id, req.params.filename, content);
  if (!ok) {
    return res.status(400).json({
      error: 'Could not update file (project missing, no current version, or invalid filename)',
    });
  }
  res.json({ ok: true });
});

// --------------------------------------------------------------------------
// Versions
// --------------------------------------------------------------------------

router.post('/:id/versions', (req, res) => {
  const { plan, files, parentVersionId, label, messageId } = (req.body ??
    {}) as CreateVersionRequest;
  if (!plan) return res.status(400).json({ error: 'plan is required' });
  if (!files) return res.status(400).json({ error: 'files is required' });

  // If client didn't specify a parent, default to the current head (linear history).
  let resolvedParent = parentVersionId ?? null;
  if (resolvedParent === undefined || resolvedParent === null) {
    resolvedParent = getCurrentVersion(req.params.id)?.id ?? null;
  }

  try {
    const version = createVersion({
      projectId: req.params.id,
      plan,
      files,
      parentVersionId: resolvedParent,
      label: label ?? null,
      messageId: messageId ?? null,
    });
    if (!version) return res.status(404).json({ error: 'Project not found' });
    res.status(201).json(version);
  } catch (err) {
    res.status(500).json({
      error: 'Failed to create version',
      details: err instanceof Error ? err.message : String(err),
    });
  }
});

export default router;
