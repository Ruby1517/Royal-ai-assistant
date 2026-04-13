# Deployment

## Local development

1. Copy env files for API and worker from `.env.example`.
2. Start infrastructure with `sh infra/scripts/dev-up.sh`.
3. Generate Prisma client with `pnpm --filter @royal-ai-assistent/api db:generate`.
4. Apply schema with `pnpm --filter @royal-ai-assistent/api db:push`.
5. Start the frontend, API, and worker with their workspace `dev` scripts.

## Production targets

- Frontend: Vercel or equivalent Next.js hosting.
- API: containerized Node.js service.
- Worker: separate long-running Node.js service.
- PostgreSQL: managed Postgres.
- Redis: managed Redis.
- S3: AWS S3 bucket with least-privilege IAM credentials.

## CI

- GitHub Actions workflow at `.github/workflows/ci.yml`
- Current checks:
  - install
  - Prisma client generation
  - lint
  - typecheck
  - build

