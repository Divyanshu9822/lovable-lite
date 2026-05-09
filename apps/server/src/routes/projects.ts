import express from 'express';
import type {
  CreateProjectRequest,
  CreateProjectWithFilesRequest,
  UpdateProjectFileRequest,
  UpdateProjectRequest,
} from '@onyx/shared';
import {
  createEmptyProject,
  createProjectWithFiles,
  deleteProject,
  getProject,
  listProjects,
  readProjectFiles,
  updateProject,
  updateProjectFile,
} from '../services/projectStore.ts';

const router = express.Router();

router.get('/', (_req, res) => {
  res.json(listProjects());
});

router.post('/', (req, res) => {
  const { prompt } = (req.body ?? {}) as CreateProjectRequest;
  if (typeof prompt !== 'string' || !prompt.trim()) {
    return res.status(400).json({ error: 'prompt is required' });
  }
  res.status(201).json(createEmptyProject(prompt));
});

router.post('/with-files', (req, res) => {
  const { prompt, files, siteMap } = (req.body ?? {}) as CreateProjectWithFilesRequest;
  if (typeof prompt !== 'string' || !prompt.trim()) {
    return res.status(400).json({ error: 'prompt is required' });
  }
  if (!files || typeof files !== 'object') {
    return res.status(400).json({ error: 'files is required' });
  }
  try {
    res.status(201).json(createProjectWithFiles(prompt, files, siteMap));
  } catch (err) {
    res.status(500).json({
      error: 'Failed to write project files',
      details: err instanceof Error ? err.message : String(err),
    });
  }
});

router.get('/:id', (req, res) => {
  const project = getProject(req.params.id);
  if (!project) return res.status(404).json({ error: 'Project not found' });
  res.json(project);
});

router.get('/:id/files', (req, res) => {
  if (!getProject(req.params.id)) {
    return res.status(404).json({ error: 'Project not found' });
  }
  const files = readProjectFiles(req.params.id);
  if (!files) return res.status(404).json({ error: 'Project has no stored files' });
  res.json(files);
});

router.put('/:id', (req, res) => {
  const { files, siteMap } = (req.body ?? {}) as UpdateProjectRequest;
  try {
    const updated = updateProject(req.params.id, files, siteMap);
    if (!updated) return res.status(404).json({ error: 'Project not found' });
    res.json(updated);
  } catch (err) {
    res.status(500).json({
      error: 'Failed to update project',
      details: err instanceof Error ? err.message : String(err),
    });
  }
});

router.put('/:id/files/:filename', (req, res) => {
  const { id, filename } = req.params;
  const { content } = (req.body ?? {}) as UpdateProjectFileRequest;
  if (typeof content !== 'string') {
    return res.status(400).json({ error: 'content is required' });
  }
  if (filename.includes('/') || filename.includes('..')) {
    return res.status(400).json({ error: 'Invalid filename' });
  }
  const ok = updateProjectFile(id, filename, content);
  if (!ok) return res.status(404).json({ error: 'Project not found' });
  res.json({ ok: true });
});

router.delete('/:id', (req, res) => {
  deleteProject(req.params.id);
  res.json({ ok: true });
});

export default router;
