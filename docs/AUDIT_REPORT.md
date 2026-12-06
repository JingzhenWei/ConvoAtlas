# ConvoAtlas V0.1.0 Comprehensive Audit Report

**Audit Date:** 2026-12-07  
**Branch:** `feature/v0.2.0-productization` (branched from `main` at `fe0656c`)  
**Audited Version:** `0.1.0`

## 1. Executive Summary

ConvoAtlas V0.1.0 provides a working MCP Apps prototype with Streamable HTTP transport (`@modelcontextprotocol/server`, `@modelcontextprotocol/express`, `@modelcontextprotocol/ext-apps`), SQLite/Drizzle persistence with FTS5 trigram search, owner-scoped Bearer/OAuth authentication, and a single-file Vite/React widget (`dist/index.html`).

However, the repository is currently an early engineering prototype rather than a release-ready open-source product:
- **P0 CI/Release Blocker:** GitHub Actions run `47672656326` failed at `Verify the packaged MCP server` (`curl: (56) Recv failure: Connection reset by peer`).
- **Functional & UX Gaps:** Topic extraction is naive for unstructured and CJK text, duplicate detection fails on non-space-delimited languages, the database lacks migration tracking, timestamps, tags, and typed relations, and the UI lacks a cohesive design system, interactive pan/zoom graph, review queue persistence, onboarding, and theme switching.
- **OSS & Launch Readiness:** Documentation files (`PRD.md`, `ARCHITECTURE.md`, `CONTRIBUTING.md`, `SECURITY.md`) are brief stubs (3–15 lines), with no issue/PR templates, privacy policy, threat model, Chinese README, screenshots, or launch materials.

---

## 2. Verification Baseline (Observed Directly)

| Check | Result | Notes |
| --- | --- | --- |
| `npm run lint` | Passed | ESLint with `typescript-eslint` recommended rules |
| `npm run typecheck` | Passed | `tsc --noEmit` clean |
| `npm run build` | Passed | Server compiled to `dist-server/`; client singlefile built (`470.78 kB`, gzip `134.74 kB`) |
| `npm test` | Passed | 2 files, 5 tests total (`store.test.ts`: 3, `mcp.test.ts`: 2) |
| `npm run test:e2e` | Passed (after `npx playwright install chromium`) | 2 Playwright tests in `tests/atlas.spec.ts` |
| `npm audit --json` | Passed | 0 vulnerabilities across 287 packages |
| `dist-server/main.js` (`HOST=0.0.0.0`, `NODE_ENV=production`) | Passed locally | Returned `200 {"status":"ok"}` on `/healthz` |
| GitHub Actions (`47672656326`) | **Failed (P0)** | `Verify the packaged MCP server` failed after 0.40s with `curl: (56) Recv failure: Connection reset by peer` |
| Local `docker` runtime | Not available locally | `docker` CLI is not installed on this Windows workstation; Docker build/run is verified via GitHub Actions Linux runners |

---

## 3. Root Cause Analysis: P0 CI Failure

Observed in `gh run view 47672656326 --log-failed` and `.github/workflows/ci.yml`:
1. `.github/workflows/ci.yml` launches the container with `docker run -d -e ATLAS_OWNER_TOKENS -p 127.0.0.1:31846:3001 convoatlas:ci` and immediately executes:
   ```bash
   curl --fail --silent --show-error --retry 12 --retry-connrefused --retry-delay 1 --max-time 3 http://127.0.0.1:31846/healthz
   ```
2. Docker's `docker-proxy` binds host port `127.0.0.1:31846` as soon as the container starts, before Node.js inside the container finishes loading modules and calling `app.listen(3001, "0.0.0.0")`.
3. When `curl` connects ~400ms later, `docker-proxy` accepts the TCP handshake and resets the connection (`ECONNRESET`, curl exit code `56`).
4. `curl --retry-connrefused` only retries exit code `7` (`Connection refused`), **not** exit code `56` (`Recv failure: Connection reset by peer`), causing immediate abort without retrying.
5. `Dockerfile` also lacks a `HEALTHCHECK`, and `ci.yml` does not dump `docker logs` when readiness fails.

---

## 4. Security, Privacy & Compliance Audit

### 4.1 Secrets & Privacy Check
- Audited all 40 tracked files (`git ls-files`) and full 4-commit Git history (`git log --stat`).
- **Result:** No hardcoded secrets, API keys, OAuth tokens, personal conversation transcripts, or PII found. `.env` and `*.sqlite*` are excluded by `.gitignore` and `.dockerignore`.

### 4.2 Dependency & License Audit
- `npm audit --json`: 0 known vulnerabilities (`97` prod, `191` dev, `55` optional, `287` total).
- License distribution in `package-lock.json`: MIT (230), Apache-2.0 (24), MPL-2.0 (12), ISC (10), BSD-2-Clause (6), BSD-3-Clause (3), BlueOak-1.0.0 (2). All compatible with the project's MIT license.
- Outdated check (`npm outdated`): Only `typescript` (`6.0.3` current vs `7.0.2` latest); current version works cleanly with `typescript-eslint@8.74.0`.

### 4.3 Security Gaps Identified
- **No rate limiting** on HTTP `/mcp` requests (DoS / brute-force token probing risk).
- **Missing HTTP security headers** (`X-Content-Type-Options: nosniff`, `Referrer-Policy`, `X-Frame-Options` on non-widget routes).
- **Reverse-proxy Origin handling:** `src/main.ts` compares `origin` only against `http://${req.get("host")}` and `oauth?.origin`, which can reject HTTPS reverse-proxy setups when running with Bearer tokens behind TLS termination.
- **No structured log redaction helper** or audit trail hygiene enforcement.
- **No `/.well-known/openai-apps-challenge` route** for ChatGPT Directory domain verification.
- **Missing security docs:** No `PRIVACY.md` or `docs/THREAT_MODEL.md`.

---

## 5. Architecture, Code Quality & Product Gaps

### 5.1 Database & Persistence (`src/schema.ts`, `src/store.ts`, `migrations/`)
- **P1:** No migration tracking table (`schema_migrations`). `AtlasStore` executes `001-initial.sql` verbatim on startup, blocking safe incremental schema evolution.
- **P1:** Missing `tags`, `category`, `created_at`, `updated_at`, and `version` on `topics`; missing `relation_type` and `created_at` on `relations`; missing `created_at` / `imported_at` / `source_format` on `conversations` and `messages`.
- **P1:** FTS5 `topic_search` only indexes `title` and `summary` (ignores tags, decisions, evidence).
- **P2:** No backup restore (`restore_atlas`) validation or migration-safe import.

### 5.2 Conversation Intelligence (`src/domain.ts`, `src/store.ts`)
- **P1:** `extract()` only handles basic `Topic:` / `#` headings or first sentences; does not infer tags, candidate relationships, or candidate decisions/actions for review.
- **P1:** Duplicate detection fails on CJK titles (`.split(" ")` produces 1 token) and misses substring/similarity scores.

### 5.3 MCP Interface (`src/mcp.ts`)
- **P1:** Hardcoded version `"0.1.0"`.
- **P1:** Missing tools for topic editing (title/summary/tags), relation management (`link_topics` / `unlink_topics`), draft listing (`list_drafts`), topic context neighborhood (`get_topic_context`), milestone/decision editing, and backup restore (`restore_atlas`).
- **P2:** No explicit prompt-injection boundary wrapper/notice for untrusted transcript excerpts returned to agents.

### 5.4 UI/UX & Graph (`src/ui.tsx`, `src/ui.css`, `preview/host.html`)
- **P1:** Monolithic 301-line `Atlas` component with raw browser controls, no design system, no navigation views, no onboarding flow, no status/tag filtering, and no user-controllable light/dark theme in preview.
- **P1:** `Graph` uses a static spiral layout on a hardcoded `780px` canvas with no pan, zoom, node dragging, status colors, edge labels, search highlight, or interactive relation editing.
- **P2:** Review Queue state is lost on widget reload because active unconfirmed drafts are not listed on startup.

### 5.5 Testing & Coverage
- **P1:** Only 5 Vitest tests and 2 Playwright tests; no coverage measurement configured; missing tests for DB migrations, rate limiting, XSS/prompt-injection safety, CJK extraction/search, duplicate detection, topic relations, backup restore, error boundary cases, and OAuth HTTP flow.

### 5.6 Documentation, Onboarding & OSS Community
- **P1:** `README.md` lacks logo, architecture diagram, screenshots, quick-start checklist, troubleshooting, and `README.zh-CN.md`.
- **P2:** Missing `CODE_OF_CONDUCT.md`, `SUPPORT.md`, GitHub Issue/PR templates, Release workflow, Social Preview SVG, and `docs/launch/` materials.
- **P2:** Missing `docs/RESEARCH.md` defining evaluation datasets, baselines, and metrics for long-term research extensions.

---

## 6. Prioritized Issue Summary

| Priority | ID | Summary |
| --- | --- | --- |
| **P0** | A-01 | Fix CI `Verify the packaged MCP server` `curl (56)` race condition + add `HEALTHCHECK` and failure logs |
| **P1** | A-02 | Add versioned SQLite migration system (`schema_migrations` + `002-v020-upgrade.sql`) |
| **P1** | A-03 | Upgrade domain intelligence: CJK-aware duplicate detection, tags/categories, candidate relations/decisions/actions |
| **P1** | A-04 | Expand persistent model & MCP tools (relations, tags, drafts queue, context query, edit/restore) |
| **P1** | A-05 | Build cohesive UI Design System, multi-view navigation, interactive pan/zoom/drag Knowledge Graph |
| **P1** | A-06 | Harden security: rate limiting, security headers, log redaction, proxy origin handling, challenge route |
| **P1** | A-07 | Expand automated test suite (target >=80% statement/line coverage on `src/`) & verify E2E |
| **P1** | A-08 | Rewrite `README.md`, add `README.zh-CN.md`, Quick Start, troubleshooting, backup/restore, screenshots |
| **P2** | A-09 | Complete OSS community files (`CODE_OF_CONDUCT.md`, `SUPPORT.md`, templates, release workflow, SVG assets) |
| **P2** | A-10 | Create `PRIVACY.md`, `docs/THREAT_MODEL.md`, `docs/launch/*`, and `docs/RESEARCH.md` |
| **P3** | A-11 | Update `CHANGELOG.md`, `ROADMAP.md`, `DECISIONS.md`, and complete V0.2.0 final independent re-audit |
