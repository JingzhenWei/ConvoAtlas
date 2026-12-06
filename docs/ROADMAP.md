# Roadmap

## V0.1.0 — Core MCP Apps Prototype (Completed)
1. Scaffold ChatGPT-native Streamable HTTP MCP connection and single-file React widget.
2. Parse text/JSON transcripts, review extracted topics, and suggest duplicates.
3. Build cards/graph views, message-level provenance detail, lifecycle states, and milestones.
4. Persist owner-isolated records in SQLite/Drizzle/FTS5 with JSON export and deletion.

## V0.2.0 — Open-Source Productization (Current)
1. Fix packaged Docker CI verification (`curl` startup race), add container `HEALTHCHECK` and `compose.yaml`.
2. Add versioned SQLite migrations (`schema_migrations`), topic categories, tags, timestamps, optimistic version checks, and typed graph edges.
3. Upgrade extraction intelligence with CJK/EN duplicate similarity, cue detection, persistent Review Queue, and backup restore (`merge` / `replace`).
4. Rebuild UI with a cohesive Light/Dark Design System and interactive pan/zoom/drag Knowledge Graph.
5. Harden security (`createRateLimiter`, security headers, `redactSecrets`, `PRIVACY.md`, `docs/THREAT_MODEL.md`) and expand test coverage >=80%.
6. Complete OSS community templates, bilingual README (`EN` / `zh-CN`), launch kit, and research interfaces (`src/research.ts`).

## V0.3.0 — Next Horizon (Planned)
1. Optional pluggable LLM `TopicSegmenter` provider for automated long-conversation segmentation with token/cost telemetry.
2. Semantic vector embeddings alongside FTS5 trigram search for cross-lingual retrieval.
3. Multi-conversation timeline view and automated ChatGPT Directory submission after live HTTPS deployment.
