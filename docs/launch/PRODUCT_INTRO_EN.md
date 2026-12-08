# ConvoAtlas — Product Introduction (English)

**Tagline:** Turn AI conversations into a living knowledge map.

## The Problem
Important decisions, architectural reasoning, and action items get buried across dozens of disconnected AI chat threads. Searching old chats yields fragmented snippets without status, ownership, or links between related workstreams.

## The Solution
**ConvoAtlas** is a ChatGPT-native **MCP Apps** workspace that turns conversation transcripts you explicitly supply or authorize into durable, reviewable, source-linked topics.

- **Human-in-the-Loop Review:** AI or local extraction proposes topics, tags, candidate decisions, and milestones—nothing becomes permanent until you review, edit duplicates, and confirm.
- **Message-Level Provenance:** Every topic, decision, and milestone traces back to the exact source message excerpt and conversation.
- **Interactive Knowledge Graph:** Pan, zoom, drag nodes, filter by lifecycle status, and connect topics with typed relationships (`related`, `depends_on`, `blocks`, `part_of`, `supersedes`).
- **7-State Lifecycle & Milestones:** Track work from `Inbox` through `Active`, `Blocked`, `Waiting`, `Review`, `Completed` (with explicit confirmation), and `Archived`.
- **Portable & Private by Design:** Local SQLite + FTS5 storage, multi-owner isolation at the MCP transport boundary, and one-click JSON backup & restore.
