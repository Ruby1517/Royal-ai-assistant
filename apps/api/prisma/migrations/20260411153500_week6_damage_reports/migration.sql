DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM pg_type
    WHERE typname = 'DamageSeverity'
  ) THEN
    IF EXISTS (
      SELECT 1
      FROM pg_enum
      WHERE enumtypid = 'DamageSeverity'::regtype
        AND enumlabel = 'major'
    ) THEN
      ALTER TYPE "DamageSeverity" RENAME VALUE 'major' TO 'severe';
    END IF;
  END IF;
END $$;

DELETE FROM "damage_reports"
WHERE id NOT IN (
  SELECT DISTINCT ON ("job_id") id
  FROM "damage_reports"
  ORDER BY "job_id", "updated_at" DESC, "created_at" DESC, id DESC
);

CREATE UNIQUE INDEX IF NOT EXISTS "damage_reports_job_id_key" ON "damage_reports"("job_id");
CREATE INDEX IF NOT EXISTS "damage_reports_severity_idx" ON "damage_reports"("severity");
CREATE INDEX IF NOT EXISTS "damage_reports_approved_at_idx" ON "damage_reports"("approved_at");
CREATE INDEX IF NOT EXISTS "damage_reports_created_at_idx" ON "damage_reports"("created_at");
