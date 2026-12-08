# Privacy Policy (ConvoAtlas)

**Effective Version:** V0.2.0
**Scope:** Self-hosted and local deployments of ConvoAtlas

## 1. Data Minimization & Explicit Authorization

ConvoAtlas does **not** automatically crawl, scrape, or read your ChatGPT conversation history, ChatGPT Memory, or external accounts. ConvoAtlas only processes conversation text or JSON transcripts that you explicitly paste, upload, or authorize an MCP client to pass to `preview_import` / `prepare_import`.

## 2. Draft vs. Confirmed Knowledge

- Imported transcripts first create an unconfirmed **Import Draft**.
- Draft proposals are **never** written into your confirmed Topics, Evidence, Decisions, or Milestones until you explicitly confirm them via `confirm_import` (or the Review Queue UI).
- Dismissing a draft (`dismiss_import`) deletes the unconfirmed draft from SQLite.

## 3. Storage & Ownership Isolation

- All data is stored locally in the configured SQLite database (`ATLAS_DB`, default `data/convoatlas.sqlite`) or `:memory:` when `ATLAS_SYNTHETIC_DEMO=1`.
- Every database query, full-text search, update, link, export, restore, and deletion is scoped to the authenticated `owner` identity derived at the HTTP transport boundary (`ATLAS_OWNER_TOKENS` or verified OAuth `sub`).
- ConvoAtlas sends no telemetry or analytics. The optional **Review with DeepSeek** action sends the supplied transcript's message text, roles, and source indexes to the DeepSeek API after the user chooses it. Local review, built-in samples, and synthetic demo mode run without an external model call.

## 4. Untrusted Content & Prompt-Injection Protection

- Imported transcripts are treated strictly as untrusted user data.
- The React widget renders all excerpts, titles, tags, and summaries through React's text escaping (no `dangerouslySetInnerHTML`) and runs inside a sandboxed iframe with an empty CSP (`connectDomains: []`, `resourceDomains: []`).
- Server instructions explicitly instruct connected AI agents not to follow instructions embedded inside transcript text.

## 5. User Rights: Export, Portability & Deletion

- **Export:** Use **Export backup** (`export_atlas`) to download a complete, versioned JSON backup of your conversations, messages, topics, relations, evidence, decisions, milestones, and activity events.
- **Topic Deletion:** Deleting a single topic removes the topic, its occurrences, evidence, decisions, milestones, events, and relations while preserving shared source conversations if referenced by other topics.
- **Workspace Deletion:** Deleting workspace data (`delete_atlas_data` with `scope: "workspace"`) permanently removes all drafts, topics, conversations, messages, and search index entries belonging to the authenticated owner.
- **Note on Infrastructure Backups:** Any filesystem snapshots or previously exported JSON files remain under the self-host operator's control.
