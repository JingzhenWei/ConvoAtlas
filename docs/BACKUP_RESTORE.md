# Backup & Restore Guide

ConvoAtlas stores all durable knowledge in a single SQLite database (`ATLAS_DB`, default `data/convoatlas.sqlite`) and supports portable JSON exports per owner.

## 1. JSON Backup (Recommended for Portability)

### Export via UI
1. Open ConvoAtlas and go to **Workspace** or **Data & Settings**.
2. Click **Export backup**.
3. Click **Download JSON** (or copy the generated JSON from the **Backup JSON** field if your MCP host does not support `downloadFile`).

### Export via MCP Tool
Authorized agents can call `export_atlas` (`{}`) to retrieve the versioned JSON backup (`version: 2`).

## 2. Restoring a JSON Backup

### Merge Mode (Non-destructive)
1. Open **Data & Settings** -> **Restore from JSON Backup**.
2. Paste the backup JSON, keep **Merge into existing workspace**, and click **Restore backup**.
3. ConvoAtlas validates the payload schema, generates fresh UUIDs scoped exclusively to your authenticated owner, and imports all conversations, messages, topics, evidence, decisions, milestones, events, and relations transactionally.

### Replace Mode (Destructive)
1. Select **Replace entire workspace**, click **Restore backup**, and confirm in the dialog (`confirmed: true`).
2. Existing owner drafts, topics, and conversations are replaced atomically inside a single SQLite transaction.

## 3. SQLite File-Level Backup (Self-Hosted Operators)

Because ConvoAtlas runs SQLite in `WAL` mode, copy the database cleanly using SQLite's online backup command rather than copying raw `-wal`/`-shm` files mid-write:

```sh
sqlite3 data/convoatlas.sqlite ".backup 'convoatlas-snapshot.sqlite'"
```

When using Docker Compose (`compose.yaml`), stop the container before copying the `convoatlas_data` volume or use `docker compose exec`:

```sh
docker compose down
```
