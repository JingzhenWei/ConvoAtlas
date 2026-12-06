# ConvoAtlas Evaluation Scorecard (V0.1.0 Baseline)

Independent baseline assessment prior to V0.2.0 upgrades (2026-12-07).

| Dimension | Baseline Score | Target (V0.2.0) | Evidence & Rationale |
| --- | ---: | ---: | --- |
| Product Requirements & Pain Points | 82 | 95 | Core provenance-first workflow (`PRD.md`, `store.ts`) solves real multi-chat topic fragmentation, but lacks tags, typed relations, persistent review queue, and backup restore. |
| Technical Architecture | 78 | 92 | Clean MCP Apps + SQLite/Drizzle/FTS5 separation (`src/mcp.ts`, `src/store.ts`), but lacks schema migration tracking, timestamps/versioning, and modular UI components. |
| Engineering Standards | 80 | 95 | ESLint + strict TS + Vitest + Playwright pass locally, but only 5 unit/integration tests and 2 E2E tests exist with no coverage reporting. |
| Feature Differentiation | 72 | 90 | Message-level citations and duplicate detection exist, but extraction is naive for CJK/unstructured text and the graph is a static spiral without pan/zoom/edit. |
| Deployment & Stability | 52 | 95 | GitHub Actions `Verify the packaged MCP server` currently fails (`curl: (56) Recv failure: Connection reset by peer`); no Docker `HEALTHCHECK` or `compose.yaml`. |
| README & Product Presentation | 48 | 95 | `README.md` is 40 lines of plain text with no logo, screenshots, architecture visual, badges, or `README.zh-CN.md`. |
| User Onboarding & Friction | 55 | 90 | Has `Try sample`, but no guided onboarding, troubleshooting guide, backup/restore guide, or one-command Compose setup. |
| Community & Launch Readiness | 42 | 90 | Minimal 3-line `CONTRIBUTING.md`, no `CODE_OF_CONDUCT.md`, no issue/PR templates, no `PRIVACY.md`, no `THREAT_MODEL.md`, no launch assets. |
| **Overall Average** | **63.63** | **92.75** | Baseline fails V0.2.0 bar (>=90 overall, >=85 per category) primarily due to CI failure, UX/graph minimalism, and missing OSS/launch infrastructure. |
