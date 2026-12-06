# ConvoAtlas V0.2.0 Improvement Plan

## Execution Strategy

Work proceeds sequentially through Phases 1–8 on branch `feature/v0.2.0-productization` using atomic Conventional Commits, with continuous verification (`lint`, `typecheck`, `build`, `test`, `test:e2e`, and GitHub Actions Docker verification).

## Phase Breakdown & Dependencies

### Phase 1: Engineering Stability & CI Fix (P0/P1)
- Fix `.github/workflows/ci.yml` Docker startup readiness wait (`--retry-all-errors` + bounded health polling + `docker logs` diagnostics on failure) and add `HEALTHCHECK` in `Dockerfile`.
- Add `@vitest/coverage-v8` and coverage thresholds/reporting in `vitest.config.ts` / `package.json`.
- Add `typecheck` step to `.github/workflows/ci.yml`.
- Push branch early or after Phase 1 to verify green CI on GitHub Actions Linux Docker runner.

### Phase 2: Persistent Knowledge Layer, Conversation Intelligence & MCP Integration (P1)
- Add `migrations/002-v020-upgrade.sql` and `schema_migrations` tracking in `AtlasStore` so V0.1.0 databases upgrade cleanly without data loss.
- Extend `topics` (`tags`, `category`, `created_at`, `updated_at`, `version`), `relations` (`relation_type`, `created_at`), `conversations` (`source_format`, `imported_at`), `decisions`/`actions` (`created_at`).
- Upgrade FTS5 search to cover `title`, `summary`, and `tags`, plus short/CJK query fallback.
- Upgrade `extract()` and duplicate matching in `src/domain.ts` & `src/store.ts` (CJK bigrams + Jaccard + containment scoring, tag/category classification, candidate decisions/actions/relations in review proposals, confidence reasons).
- Upgrade `src/mcp.ts` (`0.2.0`):
  - `open_atlas`, `preview_import`, `prepare_import`, `list_drafts`, `dismiss_import`, `confirm_import`
  - `search_topics` (with status/tag filters), `read_topic`, `get_topic_context`
  - `update_topic` (title, summary, tags, category, status, milestone toggle/edit/delete, decision add/delete)
  - `link_topics`, `unlink_topics`, `merge_topics`
  - `export_atlas`, `restore_atlas`, `delete_atlas_data`
  - Safe untrusted-content framing in tool instructions and text responses.

### Phase 3: UI/UX Productization & Knowledge Graph (P1)
- Establish CSS Design System tokens (`--bg-*`, `--surface-*`, `--text-*`, `--border-*`, status palette, typography, spacing, radii, shadows, dark/light themes) in `src/ui.css`.
- Modularize UI cleanly (`src/components/KnowledgeGraph.tsx`, `src/components/TopicDetail.tsx`, `src/components/ImportReview.tsx`, `src/components/Icons.tsx`, `src/ui.tsx`).
- Implement views: **Dashboard** (stats, quick-start onboarding, lifecycle distribution, recent updates), **Topics** (search, status & tag filters, sort, cards), **Knowledge Graph** (interactive SVG + HTML pan, zoom, drag-node, status color coding, typed edges, search-to-focus, edge creation/removal, inspector panel), **Review Queue** (persistent drafts, edit proposal title/tags/category, select/merge/dismiss), **Import** (text/JSON/sample + file upload + backup restore), **Settings / Data** (theme toggle, export/download backup, restore backup, danger zone workspace deletion).
- Preserve all existing accessible labels/controls or clean transitions so Playwright flows remain intuitive, keyboard-accessible, responsive (390px mobile + desktop + ChatGPT inline/fullscreen).

### Phase 4: Onboarding & Lowering User Friction (P1)
- Richer built-in sample conversation & 1-click guided demo experience.
- Update `.env.example`, `README.md`, `README.zh-CN.md`, `docs/CHATGPT_TEST.md`, and add `docs/TROUBLESHOOTING.md` & `docs/BACKUP_RESTORE.md`.
- Simplified Docker Compose (`compose.yaml`) for 1-command self-hosting.

### Phase 5: Privacy & Security Hardening (P1)
- Add sliding-window in-memory rate limiter in `src/main.ts` (`ATLAS_RATE_LIMIT_MAX`, `ATLAS_RATE_LIMIT_WINDOW_MS`).
- Add HTTP security headers (`X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, `X-Frame-Options` on non-preview routes).
- Support `ATLAS_TRUSTED_ORIGIN` / reverse-proxy `x-forwarded-proto` safely and `ATLAS_OPENAI_CHALLENGE_TOKEN` for `/.well-known/openai-apps-challenge`.
- Add log redaction utility (`src/security.ts`) ensuring tokens/transcripts never leak in logs/errors.
- Create `PRIVACY.md`, `docs/THREAT_MODEL.md`, and expand `SECURITY.md`.

### Phase 6: GitHub Open Source Productization (P2)
- Create custom SVG logo (`docs/assets/logo.svg`) and GitHub Social Preview banner (`docs/assets/social-preview.svg`).
- Capture real Playwright screenshots from the running app into `docs/assets/` and generate an animated preview GIF/WebP or verified sequence if tools permit, embedded in `README.md` and `README.zh-CN.md`.
- Add `CODE_OF_CONDUCT.md`, `SUPPORT.md`, updated `CONTRIBUTING.md`, `CHANGELOG.md`, `ROADMAP.md`, `.github/ISSUE_TEMPLATE/*`, `.github/PULL_REQUEST_TEMPLATE.md`, `.github/workflows/release.yml`.

### Phase 7 & 8: Launch Kit & Research Foundation (P2)
- Create `docs/launch/` suite (EN/ZH intro, feature matrix, demo script, LinkedIn, Reddit, OpenAI Developer Community, Product Hunt, Release Notes, growth KPIs, ChatGPT Directory submission checklist, Show HN fact sheet/rules check).
- Create `docs/RESEARCH.md` and `src/research.ts` evaluation schema/interfaces (Precision, Recall, F1, Recall@K, Latency, Token Cost, Task Completion Rate) with zero overhead to production runtime.

### Final Verification & Audit
- Run full test suite with coverage, Playwright E2E, capture real UI screenshots, confirm CI green on GitHub Actions, re-score objectively, and write `docs/FINAL_REPORT_V0.2.0.md`.
