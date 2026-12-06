ALTER TABLE conversations ADD COLUMN source_format TEXT NOT NULL DEFAULT 'text';
ALTER TABLE conversations ADD COLUMN imported_at TEXT NOT NULL DEFAULT '';

ALTER TABLE messages ADD COLUMN created_at TEXT NOT NULL DEFAULT '';

ALTER TABLE topics ADD COLUMN category TEXT NOT NULL DEFAULT 'General';
ALTER TABLE topics ADD COLUMN tags TEXT NOT NULL DEFAULT '[]';
ALTER TABLE topics ADD COLUMN created_at TEXT NOT NULL DEFAULT '';
ALTER TABLE topics ADD COLUMN updated_at TEXT NOT NULL DEFAULT '';
ALTER TABLE topics ADD COLUMN version INTEGER NOT NULL DEFAULT 1;

ALTER TABLE relations ADD COLUMN relation_type TEXT NOT NULL DEFAULT 'related';
ALTER TABLE relations ADD COLUMN created_at TEXT NOT NULL DEFAULT '';

ALTER TABLE decisions ADD COLUMN created_at TEXT NOT NULL DEFAULT '';
ALTER TABLE actions ADD COLUMN created_at TEXT NOT NULL DEFAULT '';
ALTER TABLE drafts ADD COLUMN created_at TEXT NOT NULL DEFAULT '';

UPDATE conversations SET imported_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE imported_at = '';
UPDATE messages SET created_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE created_at = '';
UPDATE topics SET created_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE created_at = '';
UPDATE topics SET updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE updated_at = '';
UPDATE relations SET created_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE created_at = '';
UPDATE decisions SET created_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE created_at = '';
UPDATE actions SET created_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE created_at = '';
UPDATE drafts SET created_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE created_at = '';

DROP TRIGGER IF EXISTS index_topic_insert;
DROP TRIGGER IF EXISTS index_topic_update;
DROP TRIGGER IF EXISTS index_topic_delete;
DROP TABLE IF EXISTS topic_search;

CREATE VIRTUAL TABLE topic_search USING fts5(id UNINDEXED, title, summary, tags, category, tokenize='trigram');

INSERT INTO topic_search(id, title, summary, tags, category)
SELECT id, title, summary, tags, category FROM topics;

CREATE TRIGGER index_topic_insert AFTER INSERT ON topics BEGIN
  INSERT INTO topic_search(id, title, summary, tags, category)
  VALUES (new.id, new.title, new.summary, new.tags, new.category);
END;

CREATE TRIGGER index_topic_update AFTER UPDATE OF title, summary, tags, category ON topics BEGIN
  DELETE FROM topic_search WHERE id = old.id;
  INSERT INTO topic_search(id, title, summary, tags, category)
  VALUES (new.id, new.title, new.summary, new.tags, new.category);
END;

CREATE TRIGGER index_topic_delete AFTER DELETE ON topics BEGIN
  DELETE FROM topic_search WHERE id = old.id;
END;
