import { integer, sqliteTable, text, primaryKey } from "drizzle-orm/sqlite-core";
import { statuses } from "./domain.js";

const id = () => text("id").primaryKey();
export const conversations = sqliteTable("conversations", { id: id(), owner: text().notNull(), title: text().notNull() });
export const messages = sqliteTable("messages", {
  id: id(), conversationId: text("conversation_id").notNull().references(() => conversations.id, { onDelete: "cascade" }),
  position: integer().notNull(), role: text().notNull(), content: text().notNull(),
});
export const topics = sqliteTable("topics", {
  id: id(), owner: text().notNull(), title: text().notNull(), summary: text().notNull(), status: text({ enum: statuses }).notNull(),
});
const topicId = () => text("topic_id").notNull().references(() => topics.id, { onDelete: "cascade" });
const messageId = () => text("message_id").notNull().references(() => messages.id, { onDelete: "cascade" });
const sourceId = () => text("source_id").references(() => messages.id, { onDelete: "set null" });
export const occurrences = sqliteTable("occurrences", { topicId: topicId(), messageId: messageId() },
  (table) => [primaryKey({ columns: [table.topicId, table.messageId] })]);
export const relations = sqliteTable("relations", {
  fromId: text("from_id").notNull().references(() => topics.id, { onDelete: "cascade" }),
  toId: text("to_id").notNull().references(() => topics.id, { onDelete: "cascade" }),
}, (table) => [primaryKey({ columns: [table.fromId, table.toId] })]);
export const evidence = sqliteTable("evidence", {
  id: id(), topicId: topicId(), messageId: messageId(), excerpt: text().notNull(), conclusion: text(),
});
export const decisions = sqliteTable("decisions", { id: id(), topicId: topicId(), sourceId: sourceId(), text: text().notNull() });
export const actions = sqliteTable("actions", {
  id: id(), topicId: topicId(), sourceId: sourceId(), text: text().notNull(), done: integer({ mode: "boolean" }).notNull(),
});
export const events = sqliteTable("events", { id: id(), topicId: topicId(), text: text().notNull(), at: text().notNull() });
export const drafts = sqliteTable("drafts", { id: id(), owner: text().notNull(), payload: text().notNull(), confirmed: text() });
