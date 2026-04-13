ALTER TABLE "tasks"
ADD COLUMN IF NOT EXISTS "completed_at" TIMESTAMP(3);

CREATE INDEX IF NOT EXISTS "tasks_job_id_idx" ON "tasks"("job_id");
CREATE INDEX IF NOT EXISTS "tasks_created_at_idx" ON "tasks"("created_at");

CREATE TABLE IF NOT EXISTS "daily_manager_summaries" (
  "id" UUID NOT NULL,
  "headline" VARCHAR(200) NOT NULL,
  "highlights" JSONB NOT NULL,
  "recommended_actions" JSONB NOT NULL,
  "generated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "daily_manager_summaries_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "daily_manager_summaries_generated_at_idx"
ON "daily_manager_summaries"("generated_at");
