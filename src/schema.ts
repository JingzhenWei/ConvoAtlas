import { integer, sqliteTable, text, primaryKey } from "drizzle-orm/sqlite-core";
import { categories, relationTypes, statuses } from "./domain.js";

const id = () => text("id").primaryKey();

export const schemaMigrations = sqliteTable("schema_migrations", {
  version: text("version").primaryKey(),
  appliedAt: text("applied_at").notNull(),
});

export const conversations = sqliteTable("conversations", {
  id: id(),
  owner: text().notNull(),
  title: text().notNull(),
  sourceFormat: text("source_format").notNull().default("text"),
  importedAt: text("imported_at").notNull().default(""),
});

export const messages = sqliteTable("messages", {
  id: id(),
  conversationId: text("conversation_id").notNull().references(() => conversations.id, { onDelete: "cascade" }),
  position: integer().notNull(),
  role: text().notNull(),
  content: text().notNull(),
  createdAt: text("created_at").notNull().default(""),
});

export const topics = sqliteTable("topics", {
  id: id(),
  owner: text().notNull(),
  title: text().notNull(),
  summary: text().notNull(),
  status: text({ enum: statuses }).notNull(),
  category: text({ enum: categories }).notNull().default("General"),
  tags: text().notNull().default("[]"),
  createdAt: text("created_at").notNull().default(""),
  updatedAt: text("updated_at").notNull().default(""),
  version: integer().notNull().default(1),
});

const topicId = () => text("topic_id").notNull().references(() => topics.id, { onDelete: "cascade" });
const messageId = () => text("message_id").notNull().references(() => messages.id, { onDelete: "cascade" });
const sourceId = () => text("source_id").references(() => messages.id, { onDelete: "set null" });

export const occurrences = sqliteTable(
  "occurrences",
  { topicId: topicId(), messageId: messageId() },
  (table) => [primaryKey({ columns: [table.topicId, table.messageId] })],
);

export const relations = sqliteTable(
  "relations",
  {
    fromId: text("from_id").notNull().references(() => topics.id, { onDelete: "cascade" }),
    toId: text("to_id").notNull().references(() => topics.id, { onDelete: "cascade" }),
    relationType: text("relation_type", { enum: relationTypes }).notNull().default("related"),
    createdAt: text("created_at").notNull().default(""),
  },
  (table) => [primaryKey({ columns: [table.fromId, table.toId] })],
);

export const evidence = sqliteTable("evidence", {
  id: id(),
  topicId: topicId(),
  messageId: messageId(),
  excerpt: text().notNull(),
  conclusion: text(),
});

export const decisions = sqliteTable("decisions", {
  id: id(),
  topicId: topicId(),
  sourceId: sourceId(),
  text: text().notNull(),
  createdAt: text("created_at").notNull().default(""),
});

export const actions = sqliteTable("actions", {
  id: id(),
  topicId: topicId(),
  sourceId: sourceId(),
  text: text().notNull(),
  done: integer({ mode: "boolean" }).notNull(),
  createdAt: text("created_at").notNull().default(""),
});

export const events = sqliteTable("events", {
  id: id(),
  topicId: topicId(),
  text: text().notNull(),
  at: text().notNull(),
});

export const drafts = sqliteTable("drafts", {
  id: id(),
  owner: text().notNull(),
  payload: text().notNull(),
  confirmed: text(),
  createdAt: text("created_at").notNull().default(""),
});
