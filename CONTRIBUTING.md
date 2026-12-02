# Contributing to SendHome Web

## Setup
```bash
pnpm install
cp .env.example .env.local
pnpm dev
```

## Conventional Commits & Branching
- Branch from `main`: `<type>/<short-description>`
- Commits: `feat(sender): ...`, `fix(wallet): ...`, `test(e2e): ...`, `docs: ...`

## PR Checklist
- [ ] `pnpm lint` passes
- [ ] `pnpm typecheck` passes
- [ ] `pnpm test` passes
- [ ] `pnpm build` succeeds
- [ ] Linked issue with `Closes #N`
