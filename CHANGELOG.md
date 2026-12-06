# Changelog

## 0.2.0

### Fixed
- Resolved GitHub Actions `Verify the packaged MCP server` failure (`curl: (56) Recv failure: Connection reset by peer`) by polling container `/healthz` across connection resets and logging container output on failure.
- Added Docker `HEALTHCHECK` instruction in `Dockerfile` and `compose.yaml` for self-hosted deployments.

### Added
- **Optional DeepSeek extraction:** Request source-linked topic proposals from DeepSeek with explicit consent. Local extraction and the review gate remain available.
- **Schema & Migrations:** Versioned SQLite migration runner (`schema_migrations`, `002-v020-upgrade.sql`), topic `category`, `tags`, `created_at`, `updated_at`, `version`, typed `relations`, and upgraded FTS5 indexing.
- **Intelligence & MCP Tools:** CJK/EN bigram duplicate similarity scoring, deterministic cue extraction (`Decision:`, `Action:`, `TODO:`, `决定:`, `待办:`), `list_drafts`, `get_topic_context`, `link_topics`, `unlink_topics`, `restore_atlas`, and topic/milestone editing.
- **UI & Knowledge Graph:** Light/Dark Design System tokens, multi-tab navigation (`Workspace`, `Knowledge Graph`, `Review Queue`, `Data & Settings`), interactive pan/zoom/drag Knowledge Graph with status colors and edge authoring, and file upload import.
- **Security & Documentation:** Rate limiting on `/mcp`, HTTP security headers, `redactSecrets()`, `/.well-known/openai-apps-challenge` route, `PRIVACY.md`, `docs/THREAT_MODEL.md`, `docs/TROUBLESHOOTING.md`, `docs/BACKUP_RESTORE.md`, `README.zh-CN.md`, OSS templates, `docs/launch/`, and `src/research.ts`.

## 0.1.0

- Initial MCP Apps dashboard, transcript review, duplicate suggestions, topic graph, durable provenance, lifecycle and milestones, owner isolation, and JSON backup and deletion.
