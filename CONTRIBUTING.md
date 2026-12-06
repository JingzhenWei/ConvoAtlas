# Contributing to ConvoAtlas

Welcome! We appreciate contributions of code, tests, documentation, and bug reports.

## Before You Start

1. Read [AGENTS.md](AGENTS.md), [Product Requirements](docs/PRD.md), [Architecture](docs/ARCHITECTURE.md), and [Data Model](docs/DATA_MODEL.md).
2. Review our [Code of Conduct](CODE_OF_CONDUCT.md).
3. Use **synthetic transcripts only** in tests, issues, pull requests, and screenshots—never commit real private conversations, tokens, or PII.

## Local Development Workflow

Requires Node.js 24+ and npm.

```sh
npm ci
npm run lint
npm run typecheck
npm run build
npm test
npx playwright install chromium
npm run test:e2e
```

On Windows PowerShell with restricted script policies, use `npm.cmd` or `cmd /c "npm test"`.

## Coding & Review Standards

- Use TypeScript with strict checking (`npm run typecheck`) and ESLint (`npm run lint`).
- Keep changes focused and modular. Preserve message-level provenance, explicit confirmation gates for destructive/completion actions, and owner isolation across every database operation.
- Follow Conventional Commits (`feat:`, `fix:`, `docs:`, `test:`, `chore:`).
- Record significant architectural choices in [docs/DECISIONS.md](docs/DECISIONS.md).
- Include reproduction steps and test coverage for bug fixes and new features.

## Good First Issues

Looking for a place to start? Check issues tagged `good first issue`, such as:
- Adding transcript parser adapters for new export formats (with unit tests).
- Improving Knowledge Graph layout presets and keyboard navigation.
- Expanding multilingual topic classification rules and evaluation datasets (`docs/RESEARCH.md`).
