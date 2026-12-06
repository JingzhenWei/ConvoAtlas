# Security Policy

## Core Security Principles

ConvoAtlas treats imported transcripts as **confidential user content** and **untrusted input**:

1. **Owner Isolation at the Transport Boundary:** Every database read, search, topic link, update, export, restore, and deletion is scoped strictly to the authenticated `owner` derived from HTTP Bearer tokens (`ATLAS_OWNER_TOKENS`) or verified OAuth 2.0 JWTs (`sub` claim + `atlas:access` scope).
2. **Untrusted Data Rendering:** Transcript material is rendered strictly as React text nodes without `dangerouslySetInnerHTML`. The MCP Apps widget runs inside a sandboxed iframe with `connectDomains: []` and `resourceDomains: []`.
3. **Explicit Confirmation Gates:** Draft confirmation (`confirm_import`), topic merges (`merge_topics`), topic completion (`confirmCompletion: true`), backup replacement (`restore_atlas` replace mode), and deletions (`delete_atlas_data`) require explicit confirmation flags and user approval.
4. **Transport Hardening:**
   - Non-loopback bindings (`HOST !== "127.0.0.1"`) refuse to start unless `ATLAS_OWNER_TOKENS` or OAuth is configured.
   - `/mcp` enforces Host header validation, `Origin` validation, `Cache-Control: no-store`, constant-time Bearer token comparison (`timingSafeEqual`), and configurable sliding-window rate limiting (`429 Retry-After`).
   - Error responses and logs pass through `redactSecrets()` and strip internal SQLite error details.

## Deletion & Retention Behavior

- **Topic deletion** removes the topic, occurrences, evidence, decisions, milestones, events, and relations while retaining shared source conversations if referenced by other topics.
- **Workspace deletion** removes all drafts, topics, conversations, messages, and FTS entries for the authenticated owner.
- Files already downloaded by the user or host-level filesystem backups remain under the operator's control.

## Threat Model & Privacy

See [docs/THREAT_MODEL.md](docs/THREAT_MODEL.md) and [PRIVACY.md](PRIVACY.md) for verified mitigations, residual risks, and scope boundaries.

## Reporting a Vulnerability

Please report security vulnerabilities **privately** via [GitHub Security Advisories](https://github.com/JingzhenWei/ConvoAtlas/security/advisories/new) (or directly to the repository maintainer) with:
- Affected version or commit SHA
- Minimal, redacted reproduction steps (synthetic data only)
- Expected vs. actual security impact

Do not open public issues for unpatched vulnerabilities.
