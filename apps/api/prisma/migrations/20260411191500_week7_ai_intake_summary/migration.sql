ALTER TABLE "jobs"
ADD COLUMN IF NOT EXISTS "ai_intake_summary_draft" JSONB;

CREATE INDEX IF NOT EXISTS "ai_runs_job_id_created_at_idx"
ON "ai_runs"("job_id", "created_at");
