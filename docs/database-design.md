# Database Design

## Primary datastore

- PostgreSQL is the system of record.
- Prisma manages schema definition and client generation from `apps/api/prisma/schema.prisma`.

## MVP entities

- `User`
  - Internal staff account with role, password hash, and activity ownership.
- `Customer`
  - Customer identity, preferred contact method, address, and notes.
- `Vehicle`
  - Customer-owned vehicle details, insurance company, and claim number.
- `Job`
  - Operational record linking customer, vehicle, assigned staff, intake summary, and lifecycle state.
- `DamageReport`
  - Inspection severity, affected areas, human notes, and AI summary.
- `MediaFile`
  - Uploaded job files stored in S3 with category and uploader attribution.
- `Estimate`
  - Financial draft and approval record for a job.
- `Task`
  - Internal workflow step assigned to a user and tied to a job.
- `Message`
  - Inbound or outbound communication record across SMS, email, or internal channels.
- `ActivityLog`
  - Audit trail for job-related changes and user actions.
- `AiRun`
  - Stored record of AI agent execution inputs, outputs, and review flags.
- `JobRecord`
  - Async queue bookkeeping for BullMQ jobs and provider workflows.

## Enums

- `Role`
  - `owner`, `manager`, `front_desk`, `estimator`, `technician`
- `JobLifecycleStatus`
  - `new_lead`, `scheduled`, `vehicle_arrived`, `inspection_complete`, `estimate_prepared`, `waiting_approval`, `waiting_parts`, `in_repair`, `paint`, `reassembly`, `quality_check`, `ready_for_pickup`, `closed`
- `MediaCategory`
  - `damage_photo`, `progress_photo`, `estimate_doc`, `invoice_doc`, `pickup_photo`

## Design notes

- Queue payloads and results live in `JobRecord.payload` and `JobRecord.result` as JSON for flexibility.
- Business entities should avoid embedding provider-specific ids except where reconciliation requires them.
- Status fields should be stored as enums where transitions are operationally meaningful.
- Prisma model and field names are mapped to the requested snake_case table and column names with `@@map` and `@map`.
