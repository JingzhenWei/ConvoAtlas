# Engineering Decisions

- **Optional DeepSeek extraction:** Explicitly opting in sends transcript messages to DeepSeek. The server validates source indexes before creating the same review draft used by local extraction. Synthetic demos omit external extraction even when a key is present.

- **MCP Apps Bridge:** Use official `@modelcontextprotocol/ext-apps` bridge APIs (`tools/call`, `ui/request-display-mode`, `ui/download-file`) so the identical React widget works inside ChatGPT and the local iframe preview host.
- **Deterministic + LLM-Assisted Extraction:** Keep a zero-credential deterministic extraction path (headings, CJK/EN cues, categories, tags, and bigram duplicate matching) while allowing ChatGPT or authorized MCP clients to pass structured `candidates` grounded in zero-based message indexes.
- **Explicit Confirmation Gates:** Require explicit human review and `confirmed: true` / `confirmCompletion: true` for saving drafts, merging topics, completing topics, replacing backups, and deleting data.
- **Versioned SQLite Migrations:** Track applied SQL migrations in `schema_migrations` (`001-initial`, `002-v020-upgrade`) so existing V0.1.0 SQLite databases upgrade safely in-place without data loss.
- **Typed Knowledge Graph Relations:** Extend `relations` with `relation_type` (`related`, `depends_on`, `blocks`, `part_of`, `supersedes`) and `created_at`, keeping `related` symmetric and other types directional.
- **Transport-Boundary Ownership & Security:** Derive `owner` strictly from verified HTTP Bearer tokens (`ATLAS_OWNER_TOKENS` with `timingSafeEqual`) or verified OAuth 2.0 JWTs (`atlas:access` scope). Refuse non-loopback binding without auth, apply sliding-window rate limiting on `/mcp`, and scrub secrets with `redactSecrets()`.
- **MIT License & Controlled Release:** Keep MIT licensing for open-source collaboration. Keep public infrastructure deployment and GitHub Release publication gated on explicit maintainer confirmation.

- **MCP connection failures:** Preserve the last successful view, avoid rendering an unloaded workspace as empty, and never automatically retry tool work. A manual refresh only reloads the workspace. Server diagnostics are opt-in and log response metadata, never transcript content or credentials.
