# Architecture

## System Overview

```mermaid
flowchart LR
  Host["ChatGPT or Local Preview Host (iframe)"] <-->|"postMessage JSON-RPC (MCP Apps Bridge)"| Widget["React Single-File Widget (dist/v2/index.html)"]
  Host -->|"Streamable HTTP /mcp (Bearer / OAuth JWT)"| Express["Express App + Security Middleware (src/app.ts)"]
  Agent["Authorized MCP Agent"] -->|"Streamable HTTP /mcp"| Express
  Express --> Rate["Rate Limiter & Origin/Host Guard"]
  Rate --> Auth["Owner Auth (src/auth.ts)"]
  Auth --> MCP["MCP Server Tools & Resources (src/mcp.ts)"]
  MCP --> Domain["Domain Parser & Intelligence (src/domain.ts)"]
  MCP --> Store["AtlasStore + Drizzle + FTS5 (src/store.ts)"]
  Store --> DB[("SQLite WAL Database")]
```

## Key Layers

1. **Transport & Security (`src/app.ts`, `src/auth.ts`, `src/security.ts`):**
   - Validates `Host` and `Origin` headers, applies `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, and `X-Frame-Options` headers, and rate-limits `/mcp` requests.
   - Derives an immutable `owner` string from `ATLAS_OWNER_TOKENS` (`crypto.timingSafeEqual`) or OAuth 2.0 JWT (`jose` JWKS verification + `atlas:access` scope).
   - Serves `GET /healthz`, optional `GET /.well-known/openai-apps-challenge`, and OAuth Protected Resource Metadata (`/.well-known/oauth-protected-resource/mcp`).
2. **MCP Contract (`src/mcp.ts`):**
   - Registers the UI resource (`ui://convoatlas/atlas-v2.html`) with strict CSP (`connectDomains: []`, `resourceDomains: []`).
   - Exposes 16 tools covering dashboard discovery, draft review queue, search, provenance reading, neighborhood context, metadata/lifecycle updates, typed topic linking, merging, export, backup restore, and deletion.
3. **Persistence & Migrations (`src/store.ts`, `src/schema.ts`, `migrations/`):**
   - Applies tracked SQLite migrations (`001-initial.sql`, `002-v020-upgrade.sql`) via `schema_migrations`.
   - Executes multi-table confirmations, merges, restores, and deletions inside SQLite transactions scoped by `owner`.
4. **Interactive MCP Apps UI (`src/ui.tsx`, `src/components/`, `src/ui.css`):**
   - Self-contained Vite bundle (`vite-plugin-singlefile`) running safely in a sandboxed iframe with Light/Dark themes, Workspace, Interactive Knowledge Graph, Review Queue, and Data & Settings views.

References: [OpenAI MCP server](https://developers.openai.com/plugins/build/mcp-server), [ChatGPT UI](https://developers.openai.com/plugins/build/chatgpt-ui), [connection and testing](https://developers.openai.com/plugins/deploy/connect-chatgpt), [MCP Apps SDK](https://github.com/modelcontextprotocol/ext-apps).
