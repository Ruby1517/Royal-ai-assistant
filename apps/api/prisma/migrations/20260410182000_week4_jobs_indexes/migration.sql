CREATE INDEX "jobs_status_idx" ON "jobs"("status");
CREATE INDEX "jobs_customer_id_idx" ON "jobs"("customer_id");
CREATE INDEX "jobs_vehicle_id_idx" ON "jobs"("vehicle_id");
CREATE INDEX "jobs_assigned_estimator_id_idx" ON "jobs"("assigned_estimator_id");
CREATE INDEX "jobs_assigned_technician_id_idx" ON "jobs"("assigned_technician_id");
CREATE INDEX "jobs_created_at_idx" ON "jobs"("created_at");

CREATE INDEX "activity_logs_job_id_created_at_idx" ON "activity_logs"("job_id", "created_at");
CREATE INDEX "activity_logs_entity_type_entity_id_idx" ON "activity_logs"("entity_type", "entity_id");
