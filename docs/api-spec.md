# API Spec

## Current routes

- `GET /`
  - Returns API metadata and route discovery.
- `GET /dashboard`
  - Returns service health summary for database and Redis plus basic metrics.
- `GET /jobs/:id`
  - Returns a queued or processed job record by id.
- `POST /jobs/email`
  - Queues an outbound email job.
  - Body: `{ "to": string, "subject": string, "html": string, "text"?: string }`
- `POST /jobs/sms`
  - Queues an outbound SMS job.
  - Body: `{ "to": string, "body": string }`
- `POST /jobs/ai-text`
  - Queues an AI text generation job.
  - Body: `{ "prompt": string, "systemPrompt"?: string }`
- `GET /uploads`
  - Placeholder route for upload workflows.
- `GET /webhooks`
  - Placeholder route for provider webhook workflows.

## Planned module endpoints

- `auth`
  - Login, refresh token, logout, session inspection.
- `customers`
  - CRUD, communication preferences, search.
- `vehicles`
  - CRUD, VIN lookup, damage-linked records.
- `estimates`
  - Draft generation, approval, revision history.
- `messages`
  - Conversation history, outbound message requests, delivery tracking.

