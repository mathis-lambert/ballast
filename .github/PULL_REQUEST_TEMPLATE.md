## What and why

<!-- What this changes and the problem it solves. Link the issue: "Closes #123". -->

## How it was tested

<!-- Commands run, screens checked, PDFs rendered. -->

## Checklist

- [ ] `npm run check` passes (types, lint, unit tests)
- [ ] Integration tests pass if `src/server` changed (`TEST_DATABASE_URL=… npm run test:integration`)
- [ ] Interface text goes through Fluent, in both `en` and `fr` (docs/I18N.md)
- [ ] Template changes: sample PDFs rendered and checked (`npm run pdf:sample -- ./out`)
- [ ] Schema changes come with a new migration (`npm run db:generate -- --name <change>`); applied migrations are untouched
- [ ] Docs updated where behaviour changed
- [ ] No personal data, `.env*`, `seed/*.local.json`, `data/` or `backups/` in the diff
- [ ] Commit messages follow Conventional Commits
