CREATE TABLE IF NOT EXISTS projects (
  id              TEXT PRIMARY KEY,
  prompt          TEXT NOT NULL,
  plan            TEXT,
  storage_folder  TEXT,
  created_at      TEXT NOT NULL,
  updated_at      TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS projects_created_at_idx
  ON projects(created_at DESC);
