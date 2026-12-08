# Community Sharing Drafts & Platform Rules

## 1. LinkedIn Post Draft

AI conversations are full of architecture decisions and next steps—but once you close a chat thread, that context is effectively stranded.

Today we are sharing **ConvoAtlas V0.2.0** (MIT open source): a ChatGPT-native MCP Apps workspace that turns explicitly imported conversations into a living knowledge map.

Key design principles:
- **Human-in-the-loop review:** Nothing is saved without confirmation; candidate duplicates and extracted milestones are reviewed first.
- **Message-level provenance:** Every topic, decision, and action links back to exact source message excerpts.
- **Interactive knowledge graph:** Pan, zoom, filter by lifecycle status, and connect topics with typed relationships.
- **Self-hosted & owner-isolated:** Runs locally or in Docker with SQLite + FTS5, Bearer tokens or OAuth 2.0, and full JSON backup/restore.

Explore the repository and local 1-minute preview: https://github.com/JingzhenWei/ConvoAtlas

---

## 2. Reddit Draft (`r/LocalLLaMA`, `r/ChatGPTCoding`, or `r/selfhosted` — check each subreddit's self-promotion rules first)

**Title:** ConvoAtlas v0.2.0 (MIT) – Open-source MCP Apps workspace that turns exported AI chats into a source-linked knowledge graph

I built **ConvoAtlas** because valuable decisions and TODOs keep getting lost across disconnected AI chats. Instead of claiming magic access to private chat history, it works on transcripts you explicitly paste, upload, or authorize via MCP:

- **Stack:** TypeScript, React, Vite (`@modelcontextprotocol/ext-apps`), Node.js, SQLite + Drizzle + FTS5
- **Workflow:** Import text/JSON -> review extracted topics, tags, & duplicate matches -> confirm into a 7-state lifecycle workspace -> explore an interactive Knowledge Graph with pan/zoom/typed edges
- **Privacy & Control:** Local SQLite DB, strict per-owner isolation, no telemetry, and full JSON export/restore.

Repo: https://github.com/JingzhenWei/ConvoAtlas — feedback on the MCP Apps UX and CJK/EN extraction heuristics is very welcome!

---

## 3. OpenAI Developer Community Draft

**Title:** [Open Source] ConvoAtlas v0.2.0 — ChatGPT-native MCP Apps workspace with provenance-linked topic graph

Sharing **ConvoAtlas** (`MIT`), an open-source reference implementation and workspace built on the official **MCP Apps** (`@modelcontextprotocol/ext-apps`) standard and Streamable HTTP transport:

- Renders an inline/fullscreen React widget (`ui://convoatlas/atlas-v2.html`) with strict CSP and `postMessage` bridge.
- Includes a local iframe preview host (`npm start`) for deterministic protocol/Playwright testing plus an OpenAI Secure MCP Tunnel runbook (`docs/CHATGPT_TEST.md`) and OAuth 2.0 JWT verification (`atlas:access`).
- Enforces explicit confirmation gates for draft persistence, merges, topic completion, and deletion.

Repository: https://github.com/JingzhenWei/ConvoAtlas

---

## 4. Product Hunt Launch Kit

- **Name:** ConvoAtlas
- **Tagline (<=60 chars):** Turn AI conversations into a living knowledge map
- **Short Description:** An open-source, ChatGPT-native MCP Apps workspace that converts conversations you import into reviewable, source-cited topics, milestones, and an interactive knowledge graph.
- **Topics:** Artificial Intelligence, Productivity, Open Source, Developer Tools
- **Maker Comment Checklist:** Explain the pain of stranded chat decisions, emphasize privacy-first explicit imports & provenance, link to Docker Quick Start, and invite contributors.

---

## 5. Hacker News (Show HN) — Rules Check & Factual Preparation Only

Per Show HN community guidelines (which prohibit AI-written final submissions and promotional hype):
- **Do NOT paste an AI-generated post.** The author should write the final Show HN title and opening comment in their own voice.
- **Verified Facts You Can Reference:**
  - Open-source MIT project (`TypeScript`, `Node.js 24+`, `SQLite + FTS5`, `@modelcontextprotocol/ext-apps`).
  - Works immediately locally without API keys via `npm start` (`http://127.0.0.1:3001`) using a local MCP Apps iframe bridge.
  - Enforces human-in-the-loop confirmation before saving drafts, merging, or completing topics.
  - Known limits to be transparent about: local extractor is deterministic (no built-in LLM call without an MCP host supplying structured candidates); OAuth requires an external IdP; no hosted SaaS demo URL yet.
