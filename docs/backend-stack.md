# Backend MVP Stack

## Runtime

- `apps/api`: Express API for HTTP endpoints, Prisma writes, and BullMQ producers.
- `apps/worker`: BullMQ consumers for email, SMS, and AI generation jobs.
- `infra/docker/docker-compose.yml`: Local PostgreSQL and Redis services.

## Providers

- Database: PostgreSQL via Prisma ORM.
- Queue: Redis + BullMQ.
- Storage: AWS S3.
- SMS: Twilio.
- Email: SendGrid.
- AI: OpenAI API.

## Local startup

1. `cp apps/api/.env.example apps/api/.env`
2. `cp apps/worker/.env.example apps/worker/.env`
3. `sh infra/scripts/dev-up.sh`
4. `pnpm --filter @royal-ai-assistent/api db:generate`
5. `pnpm --filter @royal-ai-assistent/api db:push`
6. `pnpm --filter @royal-ai-assistent/api dev`
7. `pnpm --filter @royal-ai-assistent/worker dev`
