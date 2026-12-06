CREATE TABLE IF NOT EXISTS conversations(id TEXT PRIMARY KEY, owner TEXT NOT NULL, title TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS messages(id TEXT PRIMARY KEY, conversation_id TEXT NOT NULL REFERENCES conversations(id) ON DELETE CASCADE, position INTEGER NOT NULL, role TEXT NOT NULL, content TEXT NOT NULL, UNIQUE(conversation_id, position));
CREATE TABLE IF NOT EXISTS topics(id TEXT PRIMARY KEY, owner TEXT NOT NULL, title TEXT NOT NULL, summary TEXT NOT NULL, status TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS topics_owner ON topics(owner);
CREATE INDEX IF NOT EXISTS conversations_owner ON conversations(owner);
CREATE TABLE IF NOT EXISTS occurrences(topic_id TEXT NOT NULL REFERENCES topics(id) ON DELETE CASCADE, message_id TEXT NOT NULL REFERENCES messages(id) ON DELETE CASCADE, PRIMARY KEY(topic_id, message_id));
CREATE TABLE IF NOT EXISTS relations(from_id TEXT NOT NULL REFERENCES topics(id) ON DELETE CASCADE, to_id TEXT NOT NULL REFERENCES topics(id) ON DELETE CASCADE, PRIMARY KEY(from_id, to_id));
CREATE TABLE IF NOT EXISTS evidence(id TEXT PRIMARY KEY, topic_id TEXT NOT NULL REFERENCES topics(id) ON DELETE CASCADE, message_id TEXT NOT NULL REFERENCES messages(id) ON DELETE CASCADE, excerpt TEXT NOT NULL, conclusion TEXT);
CREATE TABLE IF NOT EXISTS decisions(id TEXT PRIMARY KEY, topic_id TEXT NOT NULL REFERENCES topics(id) ON DELETE CASCADE, source_id TEXT REFERENCES messages(id) ON DELETE SET NULL, text TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS actions(id TEXT PRIMARY KEY, topic_id TEXT NOT NULL REFERENCES topics(id) ON DELETE CASCADE, source_id TEXT REFERENCES messages(id) ON DELETE SET NULL, text TEXT NOT NULL, done INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS events(id TEXT PRIMARY KEY, topic_id TEXT NOT NULL REFERENCES topics(id) ON DELETE CASCADE, text TEXT NOT NULL, at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS drafts(id TEXT PRIMARY KEY, owner TEXT NOT NULL, payload TEXT NOT NULL, confirmed TEXT);
CREATE INDEX IF NOT EXISTS drafts_owner ON drafts(owner);
CREATE VIRTUAL TABLE IF NOT EXISTS topic_search USING fts5(id UNINDEXED, title, summary, tokenize='trigram');
CREATE TRIGGER IF NOT EXISTS index_topic_insert AFTER INSERT ON topics BEGIN
  INSERT INTO topic_search(id, title, summary) VALUES (new.id, new.title, new.summary);
END;
CREATE TRIGGER IF NOT EXISTS index_topic_update AFTER UPDATE OF title, summary ON topics BEGIN
  DELETE FROM topic_search WHERE id = old.id;
  INSERT INTO topic_search(id, title, summary) VALUES (new.id, new.title, new.summary);
END;
CREATE TRIGGER IF NOT EXISTS index_topic_delete AFTER DELETE ON topics BEGIN
  DELETE FROM topic_search WHERE id = old.id;
END;
