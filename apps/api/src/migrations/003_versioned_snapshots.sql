ALTER TABLE snapshots
  ADD COLUMN IF NOT EXISTS version_no INTEGER,
  ADD COLUMN IF NOT EXISTS stage TEXT,
  ADD COLUMN IF NOT EXISTS label TEXT,
  ADD COLUMN IF NOT EXISTS data JSONB;

WITH numbered_snapshots AS (
  SELECT
    id,
    ROW_NUMBER() OVER (
      PARTITION BY workspace_id
      ORDER BY created_at ASC, id ASC
    ) AS next_version_no
  FROM snapshots
)
UPDATE snapshots
SET
  version_no = numbered_snapshots.next_version_no,
  stage = COALESCE(snapshots.stage, 'ai_audit'),
  label = COALESCE(NULLIF(snapshots.label, ''), NULLIF(snapshots.reason, ''), 'Initial AI audit'),
  data = COALESCE(snapshots.data, snapshots.content, '{}'::jsonb)
FROM numbered_snapshots
WHERE snapshots.id = numbered_snapshots.id;

ALTER TABLE snapshots
  ALTER COLUMN version_no SET NOT NULL,
  ALTER COLUMN stage SET NOT NULL,
  ALTER COLUMN label SET NOT NULL,
  ALTER COLUMN data SET NOT NULL;

ALTER TABLE snapshots
  ADD CONSTRAINT snapshots_workspace_version_no_key UNIQUE (workspace_id, version_no),
  ADD CONSTRAINT snapshots_version_no_check CHECK (version_no >= 1),
  ADD CONSTRAINT snapshots_stage_check CHECK (
    stage IN ('ai_audit', 'client_form', 'freelancer_edit')
  );

ALTER TABLE snapshots
  DROP COLUMN IF EXISTS reason,
  DROP COLUMN IF EXISTS content;

CREATE OR REPLACE FUNCTION reject_snapshot_update()
RETURNS TRIGGER AS $$
BEGIN
  RAISE EXCEPTION 'snapshots are immutable';
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS snapshots_reject_updates ON snapshots;
CREATE TRIGGER snapshots_reject_updates
BEFORE UPDATE ON snapshots
FOR EACH ROW
EXECUTE FUNCTION reject_snapshot_update();

CREATE INDEX IF NOT EXISTS snapshots_workspace_version_no_idx
  ON snapshots (workspace_id, version_no ASC);
