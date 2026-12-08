# ConvoAtlas V0.2.0 Feature Matrix

| Capability | Details | Status |
| --- | --- | --- |
| **MCP Apps Native UI** | Single-file React/Vite widget (`ui://convoatlas/atlas-v2.html`) supporting inline & fullscreen modes | Implemented |
| **Transcript Import** | Plain text, JSON transcripts, `.txt/.md/.json` upload, and built-in sample scenarios | Implemented |
| **Topic Extraction & Classification** | Deterministic EN/ZH topic grouping, 8 categories, tag extraction, candidate decisions & milestones | Implemented |
| **Duplicate Detection** | Normalized + CJK bigram + containment + Jaccard similarity scoring with merge option | Implemented |
| **Persistent Review Queue** | Unconfirmed drafts stored in SQLite (`list_drafts`), editable title/category/tags before confirmation | Implemented |
| **Interactive Knowledge Graph** | Pan, zoom, node drag, status coloring, search highlight, typed edges (`depends_on`, `blocks`, `part_of`, `supersedes`, `related`) | Implemented |
| **Lifecycle & Provenance** | 7 lifecycle states, confirmation-gated `Completed`, milestones, decisions, message citations, event history | Implemented |
| **Full-Text Search** | SQLite FTS5 trigram index over `title`, `summary`, `tags`, `category` + short/CJK fallback | Implemented |
| **Agent MCP Tools** | `open_atlas`, `preview_import`, `prepare_import`, `list_drafts`, `dismiss_import`, `confirm_import`, `search_topics`, `read_topic`, `get_topic_context`, `update_topic`, `link_topics`, `unlink_topics`, `merge_topics`, `export_atlas`, `restore_atlas`, `delete_atlas_data` | Implemented |
| **Security & Isolation** | Owner scoping (`ATLAS_OWNER_TOKENS` / OAuth 2.0 JWT), rate limiter, security headers, secret redaction | Implemented |
| **Backup & Portability** | Schema v2 JSON export, file download via MCP host, transactional merge/replace restore | Implemented |
