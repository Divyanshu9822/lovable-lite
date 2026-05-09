CREATE TABLE projects (
  id              TEXT PRIMARY KEY,
  name            TEXT,
  head_version_id TEXT REFERENCES versions(id),
  created_at      TEXT NOT NULL,
  updated_at      TEXT NOT NULL
);

CREATE TABLE messages (
  id          TEXT PRIMARY KEY,
  project_id  TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  role        TEXT NOT NULL CHECK (role IN ('user','assistant')),
  content     TEXT NOT NULL,
  metadata    TEXT,
  created_at  TEXT NOT NULL
);
CREATE INDEX messages_project_idx ON messages(project_id, created_at);

CREATE TABLE versions (
  id                TEXT PRIMARY KEY,
  project_id        TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  parent_version_id TEXT REFERENCES versions(id),
  label             TEXT,
  plan              TEXT NOT NULL,
  message_id        TEXT REFERENCES messages(id),
  created_at        TEXT NOT NULL
);
CREATE INDEX versions_project_idx ON versions(project_id, created_at DESC);

CREATE TABLE settings (
  id            INTEGER PRIMARY KEY CHECK (id = 1),
  llm_provider  TEXT NOT NULL,
  llm_model     TEXT NOT NULL,
  updated_at    TEXT NOT NULL
);
