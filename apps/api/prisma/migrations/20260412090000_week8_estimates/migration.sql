DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM pg_type
    WHERE typname = 'EstimateStatus'
  ) THEN
    IF EXISTS (
      SELECT 1
      FROM pg_enum
      WHERE enumtypid = 'EstimateStatus'::regtype
        AND enumlabel = 'sent'
    ) THEN
      ALTER TYPE "EstimateStatus" RENAME VALUE 'sent' TO 'approved';
    END IF;

    IF EXISTS (
      SELECT 1
      FROM pg_enum
      WHERE enumtypid = 'EstimateStatus'::regtype
        AND enumlabel = 'rejected'
    ) THEN
      ALTER TYPE "EstimateStatus" RENAME VALUE 'rejected' TO 'superseded';
    END IF;
  END IF;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS "estimates_job_id_version_key"
ON "estimates"("job_id", "version");

CREATE INDEX IF NOT EXISTS "estimates_job_id_idx"
ON "estimates"("job_id");

CREATE INDEX IF NOT EXISTS "estimates_status_idx"
ON "estimates"("status");

CREATE INDEX IF NOT EXISTS "estimates_approved_at_idx"
ON "estimates"("approved_at");

CREATE INDEX IF NOT EXISTS "estimates_created_at_idx"
ON "estimates"("created_at");
