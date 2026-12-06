# Data Model (Schema V2)

## Core Entities

- **`schema_migrations`**: Tracks applied SQL migration versions (`001-initial`, `002-v020-upgrade`) and timestamps.
- **`conversations`**: Owned by `owner`, stores `title`, `source_format`, and `imported_at`.
- **`messages`**: Ordered (`position`) messages belonging to a `conversation_id` with `role`, `content`, and `created_at`.
- **`topics`**: Owned by `owner`, stores `title`, `summary`, lifecycle `status` (`Inbox`, `Active`, `Blocked`, `Waiting`, `Review`, `Completed`, `Archived`), `category`, JSON `tags`, `created_at`, `updated_at`, and optimistic `version`.
- **`occurrences`**: Many-to-many join between `topics` and `messages` preserving message-level provenance.
- **`relations`**: Links two owned topics (`from_id`, `to_id`) with `relation_type` (`related`, `depends_on`, `blocks`, `part_of`, `supersedes`) and `created_at`.
- **`evidence`**: Cites a `message_id` for a `topic_id` and records `excerpt` and optional `conclusion`.
- **`decisions`**: Confirmed decisions tied to a `topic_id` and optional `source_id` message.
- **`actions`**: Milestones tied to a `topic_id` with `done` boolean (`progress = round(100 * done / total)`) and optional `source_id`.
- **`events`**: Immutable lifecycle, metadata, link, merge, and restore audit log (`at`, `text`).
- **`drafts`**: Stores unconfirmed import review proposals separately from confirmed records until approved or dismissed.
- **`topic_search` (FTS5)**: Trigram full-text index synchronized via triggers over `title`, `summary`, `tags`, and `category`.
