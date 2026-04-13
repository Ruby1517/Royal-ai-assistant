# Architecture

## Monorepo shape

- `apps/web`: Next.js frontend using App Router, Tailwind CSS, React Query, and Zustand.
- `apps/api`: Express backend with module-oriented structure, Prisma access, queue producers, and provider integrations.
- `apps/worker`: BullMQ worker process for messaging and AI jobs.
- `packages/types`: Shared domain and DTO types.
- `packages/utils`: Shared date, currency, validation, and formatting helpers.
- `infra/docker`: Local PostgreSQL and Redis stack.

## Runtime boundaries

- The web app talks to the API over HTTP.
- The API writes canonical state to PostgreSQL through Prisma.
- The API enqueues background work to BullMQ over Redis.
- The worker consumes queue jobs and calls external providers such as Twilio, SendGrid, and OpenAI.
- S3 is used for generated artifacts and upload-related workflows.

## MVP design choices

- Node.js across API and worker for operational simplicity.
- Express instead of NestJS to keep the MVP thinner.
- PostgreSQL for relational data and reporting-friendly schema evolution.
- Redis and BullMQ for asynchronous work and retryable integrations.
- OpenAI first for AI workflows; no custom model training in MVP.

