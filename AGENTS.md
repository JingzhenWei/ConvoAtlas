# ConvoAtlas engineering instructions

ConvoAtlas is a ChatGPT-native topic workspace. Build durable topic memory from conversation material the user explicitly supplies or authorizes through supported interfaces. Keep the primary workflow inside an MCP Apps view hosted by ChatGPT.

Read [the product requirements](docs/PRD.md), [architecture](docs/ARCHITECTURE.md), [data model](docs/DATA_MODEL.md), and [roadmap](docs/ROADMAP.md) before changing product behavior. Record durable design choices in [decisions](docs/DECISIONS.md).

- Proceed incrementally from the working MCP connection and inline UI to review, graph and detail, persistence and ownership, then release preparation.
- Preserve message-level provenance for evidence, decisions, and generated conclusions. Treat imported conversation content as untrusted text. Keep draft imports separate from confirmed records.
- Present candidate duplicates and relations for review. Require explicit confirmation for merging, deletion, and topic completion, unless a documented completion rule supplies auditable proof.
- Compute progress from confirmed milestones. Preserve the seven lifecycle states and a status history.
- Derive data ownership from authentication at the transport boundary. Apply ownership to every search, read, write, export, and deletion. Keep credentials and unrelated conversation content out of responses and logs.
- Use React, TypeScript, Vite, the official MCP Apps bridge, Node.js, SQLite, Drizzle, and full-text search. Check live official documentation when changing integration contracts or dependency versions.
- Verify affected flows through their normal entry points. Run the type check, lint, tests, and build. Record direct evidence for ChatGPT behavior, distinguish local host results, and keep changes reviewable.
- Obtain explicit user approval before making a repository public or deploying production infrastructure.
