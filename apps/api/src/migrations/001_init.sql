CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS schema_migrations (
  name TEXT PRIMARY KEY,
  applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS workspaces (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  raw_text TEXT NOT NULL,
  edit_token_hash TEXT NOT NULL,
  client_slug TEXT NOT NULL UNIQUE,
  degraded_mode BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS workspace_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  category TEXT NOT NULL,
  label TEXT NOT NULL,
  bucket TEXT NOT NULL CHECK (bucket IN ('confirmed', 'unclear', 'missing')),
  value TEXT NULL,
  quote TEXT NULL,
  quote_start INTEGER NULL,
  quote_end INTEGER NULL,
  provenance TEXT NOT NULL CHECK (
    provenance IN ('source_text', 'client_form', 'freelancer')
  ),
  degraded BOOLEAN NOT NULL DEFAULT FALSE,
  version INTEGER NOT NULL DEFAULT 1 CHECK (version >= 1),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (workspace_id, category),
  CHECK (
    (quote_start IS NULL AND quote_end IS NULL)
    OR (
      quote_start IS NOT NULL
      AND quote_end IS NOT NULL
      AND quote_start >= 0
      AND quote_end >= quote_start
    )
  )
);

CREATE TABLE IF NOT EXISTS audit_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  item_id UUID NULL REFERENCES workspace_items(id) ON DELETE SET NULL,
  actor TEXT NOT NULL CHECK (actor IN ('system', 'freelancer', 'client')),
  action TEXT NOT NULL,
  before_state JSONB NULL,
  after_state JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS questions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  item_id UUID NOT NULL REFERENCES workspace_items(id) ON DELETE CASCADE,
  question_text TEXT NOT NULL,
  priority INTEGER NOT NULL CHECK (priority > 0),
  resolved BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (workspace_id, item_id)
);

CREATE TABLE IF NOT EXISTS client_responses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  item_id UUID NOT NULL REFERENCES workspace_items(id) ON DELETE CASCADE,
  answer TEXT NOT NULL,
  submitted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (workspace_id, item_id)
);

CREATE TABLE IF NOT EXISTS snapshots (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  reason TEXT NOT NULL,
  content JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS analysis_runs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  attempts INTEGER NOT NULL DEFAULT 0,
  quotes_rejected INTEGER NOT NULL DEFAULT 0,
  items_repaired INTEGER NOT NULL DEFAULT 0,
  items_degraded INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL CHECK (status IN ('success', 'degraded', 'failed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS workspaces_set_updated_at ON workspaces;
CREATE TRIGGER workspaces_set_updated_at
BEFORE UPDATE ON workspaces
FOR EACH ROW
EXECUTE FUNCTION set_updated_at();

DROP TRIGGER IF EXISTS workspace_items_set_updated_at ON workspace_items;
CREATE TRIGGER workspace_items_set_updated_at
BEFORE UPDATE ON workspace_items
FOR EACH ROW
EXECUTE FUNCTION set_updated_at();

CREATE INDEX IF NOT EXISTS workspace_items_workspace_id_idx
  ON workspace_items(workspace_id);

CREATE INDEX IF NOT EXISTS audit_events_workspace_id_idx
  ON audit_events(workspace_id, created_at DESC);

CREATE INDEX IF NOT EXISTS questions_workspace_id_idx
  ON questions(workspace_id);