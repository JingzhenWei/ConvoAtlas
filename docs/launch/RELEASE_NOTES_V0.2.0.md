# ConvoAtlas V0.2.0 Release Notes

**Status:** Release draft for `v0.2.0` on `feature/v0.2.0-productization`

## Highlights

- **Optional DeepSeek review:** Request semantic topic grouping with message-level citations before confirming imports.

- **CI & Docker Stability Fix:** Resolved the `curl (56) Connection reset by peer` startup race in GitHub Actions Docker verification and added a native `HEALTHCHECK` plus `compose.yaml` for 1-command self-hosting.
- **Database Migrations & V2 Persistent Layer:** Added tracked SQLite migrations (`schema_migrations`, `002-v020-upgrade.sql`), topic categories, tags, timestamps, optimistic version checks, typed topic relations (`related`, `depends_on`, `blocks`, `part_of`, `supersedes`), and expanded FTS5 search.
- **Multilingual Intelligence:** Added CJK-aware bigram similarity for duplicate detection, deterministic category/tag extraction, and candidate decision/milestone extraction for human review.
- **Expanded MCP Toolset:** Added `list_drafts`, `get_topic_context`, `link_topics`, `unlink_topics`, and `restore_atlas`, plus metadata editing and milestone reopen/remove in `update_topic`.
- **Productized UI & Interactive Knowledge Graph:** Rebuilt the MCP Apps widget with a cohesive Light/Dark Design System, multi-tab navigation (`Workspace`, `Knowledge Graph`, `Review Queue`, `Data & Settings`), and an interactive pan/zoom/drag Knowledge Graph.
- **Security & Privacy Hardening:** Added sliding-window rate limiting, HTTP security headers, `redactSecrets()`, `/.well-known/openai-apps-challenge` verification support, `PRIVACY.md`, and `docs/THREAT_MODEL.md`.
- **OSS & Launch Readiness:** Added `README.zh-CN.md`, troubleshooting and backup guides, issue/PR templates, `CODE_OF_CONDUCT.md`, `SUPPORT.md`, research evaluation interfaces (`src/research.ts`), and `docs/launch/`.
