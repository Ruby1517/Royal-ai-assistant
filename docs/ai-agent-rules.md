# AI Agent Rules

## Product rules

- OpenAI is the only AI provider in MVP.
- No custom model training or fine-tuning in MVP.
- AI outputs are assistive drafts, not final authority.
- Human review is required before customer-facing estimates or irreversible workflow changes.

## Operational rules

- Persist prompts, outputs, and job metadata where auditability matters.
- Do not allow AI jobs to mutate canonical job, estimate, or customer records without explicit application logic and review.
- Use background jobs for non-trivial AI tasks to avoid blocking request threads.
- Separate AI task types by intent: intake summaries, estimate drafts, and daily summaries should remain distinct job names.

## Safety rules

- Never send raw provider errors directly to end users.
- Avoid including secrets, access tokens, or full PII in prompts unless strictly necessary.
- Prefer structured context over dumping full object graphs into prompts.
- Log enough metadata for debugging, but avoid storing sensitive message contents in logs by default.

