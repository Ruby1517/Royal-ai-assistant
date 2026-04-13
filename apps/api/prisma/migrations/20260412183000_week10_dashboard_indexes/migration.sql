CREATE INDEX IF NOT EXISTS "jobs_eta_date_idx" ON "jobs"("eta_date");
CREATE INDEX IF NOT EXISTS "jobs_updated_at_idx" ON "jobs"("updated_at");
CREATE INDEX IF NOT EXISTS "tasks_due_date_idx" ON "tasks"("due_date");
CREATE INDEX IF NOT EXISTS "tasks_status_idx" ON "tasks"("status");
CREATE INDEX IF NOT EXISTS "tasks_assigned_to_user_id_idx" ON "tasks"("assigned_to_user_id");
CREATE INDEX IF NOT EXISTS "messages_direction_created_at_idx" ON "messages"("direction", "created_at");
