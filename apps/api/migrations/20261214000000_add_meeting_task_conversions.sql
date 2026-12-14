-- Links a Central Hub meeting to a local 247GBS follow-up task so a completed
-- or accepted meeting can be converted once (replaces the legacy appointment
-- conversion link). Idempotent so it can be re-run safely.
BEGIN;

CREATE TABLE IF NOT EXISTS "meeting_task_conversions" (
  "meetingId" uuid PRIMARY KEY,
  "taskId" uuid NOT NULL UNIQUE,
  "convertedByUserId" uuid,
  "convertedAt" timestamptz NOT NULL DEFAULT now(),
  "createdAt" timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS "IDX_meeting_task_conversions_taskId"
  ON "meeting_task_conversions" ("taskId");

COMMIT;
