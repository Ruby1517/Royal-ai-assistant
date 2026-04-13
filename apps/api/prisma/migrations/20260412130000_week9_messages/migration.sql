DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM pg_type
    WHERE typname = 'MessageChannel'
  ) THEN
    IF EXISTS (
      SELECT 1
      FROM pg_enum
      WHERE enumlabel = 'internal'
        AND enumtypid = 'MessageChannel'::regtype
    ) THEN
      CREATE TYPE "MessageChannel_new" AS ENUM ('sms', 'email');

      ALTER TABLE "messages"
        ALTER COLUMN "channel" TYPE "MessageChannel_new"
        USING CASE
          WHEN "channel"::text = 'internal' THEN 'email'::"MessageChannel_new"
          ELSE "channel"::text::"MessageChannel_new"
        END;

      ALTER TYPE "MessageChannel" RENAME TO "MessageChannel_old";
      ALTER TYPE "MessageChannel_new" RENAME TO "MessageChannel";
      DROP TYPE "MessageChannel_old";
    END IF;
  END IF;
END $$;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM pg_type
    WHERE typname = 'MessageStatus'
  ) THEN
    IF EXISTS (
      SELECT 1
      FROM pg_enum
      WHERE enumlabel = 'read'
        AND enumtypid = 'MessageStatus'::regtype
    ) THEN
      CREATE TYPE "MessageStatus_new" AS ENUM ('queued', 'processing', 'sent', 'delivered', 'failed');

      ALTER TABLE "messages"
        ALTER COLUMN "status" TYPE "MessageStatus_new"
        USING CASE
          WHEN "status"::text = 'read' THEN 'delivered'::"MessageStatus_new"
          ELSE "status"::text::"MessageStatus_new"
        END;

      ALTER TYPE "MessageStatus" RENAME TO "MessageStatus_old";
      ALTER TYPE "MessageStatus_new" RENAME TO "MessageStatus";
      DROP TYPE "MessageStatus_old";
    ELSIF NOT EXISTS (
      SELECT 1
      FROM pg_enum
      WHERE enumlabel = 'processing'
        AND enumtypid = 'MessageStatus'::regtype
    ) THEN
      ALTER TYPE "MessageStatus" ADD VALUE 'processing' AFTER 'queued';
    END IF;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS "messages_job_id_idx" ON "messages"("job_id");
CREATE INDEX IF NOT EXISTS "messages_customer_id_idx" ON "messages"("customer_id");
CREATE INDEX IF NOT EXISTS "messages_channel_idx" ON "messages"("channel");
CREATE INDEX IF NOT EXISTS "messages_status_idx" ON "messages"("status");
CREATE INDEX IF NOT EXISTS "messages_provider_message_id_idx" ON "messages"("provider_message_id");
CREATE INDEX IF NOT EXISTS "messages_created_at_idx" ON "messages"("created_at");
