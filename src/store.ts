import { randomUUID as uuid } from "node:crypto";
import { mkdirSync, readFileSync } from "node:fs";
import { dirname } from "node:path";
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { and, desc, eq, inArray, isNull, or } from "drizzle-orm";
import type { z } from "zod";
import {
  backupSchema,
  categories,
  computeTitleSimilarity,
  extract,
  type BackupPayload,
  type Candidate,
  type Category,
  type Detail,
  type Draft,
  type DraftSummary,
  type RelatedTopicSummary,
  type RelationType,
  type Status,
  type Topic,
  type TopicContext,
  type Transcript,
  type View,
  type updateSchema,
} from "./domain.js";
import * as tables from "./schema.js";

export type ListFilters = {
  status?: Status;
  category?: Category;
  tag?: string;
};

export type ConfirmChoice = {
  index: number;
  mergeInto?: string;
  title?: string;
  category?: Category;
  tags?: string[];
  includeDecisions?: string[];
  includeActions?: string[];
};

function parseTags(raw: string | null | undefined): string[] {
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === "string") : [];
  } catch {
    return [];
  }
}

export class AtlasStore {
  private readonly sqlite;
  private readonly db;

  constructor(path: string) {
    if (path !== ":memory:") mkdirSync(dirname(path), { recursive: true });
    this.sqlite = new Database(path);
    this.db = drizzle(this.sqlite);
    this.sqlite.exec("PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL; PRAGMA busy_timeout = 5000;");
    this.migrate();
  }

  private migrate() {
    this.sqlite.exec(
      "CREATE TABLE IF NOT EXISTS schema_migrations(version TEXT PRIMARY KEY, applied_at TEXT NOT NULL);",
    );
    const hasMigration = (version: string) =>
      Boolean(this.sqlite.prepare<[string], { version: string }>("SELECT version FROM schema_migrations WHERE version = ?").get(version));
    const recordMigration = (version: string) => {
      this.sqlite.prepare("INSERT OR IGNORE INTO schema_migrations(version, applied_at) VALUES (?, ?)").run(
        version,
        new Date().toISOString(),
      );
    };

    const existingConversations = this.sqlite
      .prepare<[], { name: string }>("SELECT name FROM sqlite_master WHERE type='table' AND name='conversations'")
      .get();

    if (!hasMigration("001-initial")) {
      if (!existingConversations) {
        this.sqlite.exec(readFileSync(new URL("../migrations/001-initial.sql", import.meta.url), "utf8"));
      }
      recordMigration("001-initial");
    }

    if (!hasMigration("002-v020-upgrade")) {
      const topicCols = this.sqlite.prepare<[], { name: string }>("PRAGMA table_info(topics)").all().map((c) => c.name);
      if (!topicCols.includes("category")) {
        this.sqlite.exec(readFileSync(new URL("../migrations/002-v020-upgrade.sql", import.meta.url), "utf8"));
      }
      recordMigration("002-v020-upgrade");
    }
  }

  close() {
    this.sqlite.close();
  }

  private findTopic(owner: string, id: string) {
    const topic = this.db
      .select()
      .from(tables.topics)
      .where(and(eq(tables.topics.owner, owner), eq(tables.topics.id, id)))
      .get();
    if (!topic) throw new Error("Topic not found.");
    return topic;
  }

  private mapTopic(row: typeof tables.topics.$inferSelect): Topic {
    return {
      id: row.id,
      title: row.title,
      summary: row.summary,
      status: row.status,
      progress: this.progress(row.id),
      category: (categories.includes(row.category as Category) ? row.category : "General") as Category,
      tags: parseTags(row.tags),
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
      version: row.version,
    };
  }

  preview(owner: string, transcript: Transcript, candidates?: Candidate[], sourceFormat = "text"): Draft {
    const { topics } = this.list(owner);
    const createdAt = new Date().toISOString();
    const draft: Draft = {
      id: uuid(),
      createdAt,
      transcript,
      proposals: extract(transcript, candidates).map((candidate) => {
        const duplicates = topics
          .map((topic) => {
            const match = computeTitleSimilarity(candidate.title, topic.title);
            return match ? { id: topic.id, title: topic.title, score: match.score, reason: match.reason } : null;
          })
          .filter((item): item is NonNullable<typeof item> => item !== null)
          .sort((a, b) => b.score - a.score)
          .slice(0, 5);
        return { ...candidate, duplicates };
      }),
    };
    this.db
      .insert(tables.drafts)
      .values({
        id: draft.id,
        owner,
        payload: JSON.stringify({ ...draft, sourceFormat }),
        createdAt,
      })
      .run();
    return draft;
  }

  listDrafts(owner: string): DraftSummary[] {
    const rows = this.db
      .select()
      .from(tables.drafts)
      .where(and(eq(tables.drafts.owner, owner), isNull(tables.drafts.confirmed)))
      .orderBy(desc(tables.drafts.createdAt))
      .all();
    return rows.map((row) => {
      const draft = JSON.parse(row.payload) as Draft;
      return {
        id: row.id,
        title: draft.transcript.title,
        proposalCount: draft.proposals.length,
        createdAt: row.createdAt || draft.createdAt || "",
        draft,
      };
    });
  }

  discard(owner: string, draftId: string) {
    this.db.delete(tables.drafts).where(and(eq(tables.drafts.owner, owner), eq(tables.drafts.id, draftId))).run();
  }

  confirm(owner: string, draftId: string, choices: ConfirmChoice[]): View {
    this.sqlite.exec("BEGIN IMMEDIATE");
    try {
      const row = this.db
        .select()
        .from(tables.drafts)
        .where(and(eq(tables.drafts.owner, owner), eq(tables.drafts.id, draftId)))
        .get();
      if (!row) throw new Error("Import draft not found.");
      const normalizedChoices = [...choices].sort((a, b) => a.index - b.index);
      const confirmation = JSON.stringify(normalizedChoices);
      if (row.confirmed !== null && row.confirmed !== confirmation) {
        throw new Error("This draft was already confirmed with different selections.");
      }
      if (row.confirmed === null) {
        const stored = JSON.parse(row.payload) as Draft & { sourceFormat?: string };
        this.saveDraft(owner, stored, choices, confirmation, stored.sourceFormat ?? "text");
      }
      this.sqlite.exec("COMMIT");
    } catch (error) {
      this.sqlite.exec("ROLLBACK");
      throw error;
    }
    return this.list(owner);
  }

  private saveDraft(
    owner: string,
    draft: Draft,
    choices: ConfirmChoice[],
    confirmation: string,
    sourceFormat: string,
  ) {
    if (new Set(choices.map(({ index }) => index)).size !== choices.length) {
      throw new Error("Select each proposal once.");
    }
    const now = new Date().toISOString();
    const conversationId = uuid();
    this.db
      .insert(tables.conversations)
      .values({ id: conversationId, owner, title: draft.transcript.title, sourceFormat, importedAt: now })
      .run();
    const messages = draft.transcript.messages.map((message, position) => ({
      ...message,
      id: uuid(),
      position,
      conversationId,
      createdAt: now,
    }));
    for (const message of messages) this.db.insert(tables.messages).values(message).run();

    const topicIds = new Set<string>();
    for (const choice of choices) {
      const { index, mergeInto } = choice;
      const proposal = draft.proposals[index];
      if (!proposal) throw new Error("Unknown proposal.");
      const id = mergeInto ? this.findTopic(owner, mergeInto).id : uuid();
      const title = (choice.title ?? proposal.title).trim().slice(0, 100);
      const category = choice.category ?? proposal.category ?? "General";
      const tags = [...new Set(choice.tags ?? proposal.tags ?? [])].slice(0, 10);

      if (!mergeInto) {
        this.db
          .insert(tables.topics)
          .values({
            id,
            owner,
            title,
            status: "Inbox",
            summary: (proposal.conclusion ?? messages[proposal.messageIndexes[0]].content).slice(0, 500),
            category,
            tags: JSON.stringify(tags),
            createdAt: now,
            updatedAt: now,
            version: 1,
          })
          .run();
      } else if (tags.length > 0) {
        const existing = this.findTopic(owner, id);
        const mergedTags = [...new Set([...parseTags(existing.tags), ...tags])].slice(0, 15);
        this.db
          .update(tables.topics)
          .set({ tags: JSON.stringify(mergedTags), updatedAt: now, version: existing.version + 1 })
          .where(eq(tables.topics.id, id))
          .run();
      }
      topicIds.add(id);
      const primaryMessageId = messages[proposal.messageIndexes[0]]?.id ?? null;
      for (const messageIndex of proposal.messageIndexes) {
        const message = messages[messageIndex];
        this.db.insert(tables.occurrences).values({ topicId: id, messageId: message.id }).onConflictDoNothing().run();
        this.db
          .insert(tables.evidence)
          .values({
            id: uuid(),
            topicId: id,
            messageId: message.id,
            excerpt: message.content.slice(0, 800),
            conclusion: proposal.conclusion,
          })
          .run();
      }
      for (const dec of choice.includeDecisions ?? []) {
        if (dec.trim()) {
          this.db
            .insert(tables.decisions)
            .values({ id: uuid(), topicId: id, sourceId: primaryMessageId, text: dec.trim().slice(0, 1000), createdAt: now })
            .run();
        }
      }
      for (const act of choice.includeActions ?? []) {
        if (act.trim()) {
          this.db
            .insert(tables.actions)
            .values({ id: uuid(), topicId: id, sourceId: primaryMessageId, text: act.trim().slice(0, 300), done: false, createdAt: now })
            .run();
        }
      }
      this.log(id, mergeInto ? "New conversation linked" : "Created from confirmed import");
    }

    const ids = [...topicIds].sort();
    for (const [index, fromId] of ids.entries()) {
      for (const toId of ids.slice(index + 1)) {
        this.db
          .insert(tables.relations)
          .values({ fromId, toId, relationType: "related", createdAt: now })
          .onConflictDoNothing()
          .run();
      }
    }
    this.db.update(tables.drafts).set({ confirmed: confirmation, payload: "{}" }).where(eq(tables.drafts.id, draft.id)).run();
  }

  private log(topicId: string, text: string) {
    this.db.insert(tables.events).values({ id: uuid(), topicId, text, at: new Date().toISOString() }).run();
  }

  list(owner: string, query = "", filters: ListFilters = {}): View {
    const term = query.trim();
    let matchIds = new Set<string>();
    if ([...term].length >= 3) {
      try {
        const matched = this.sqlite
          .prepare<[string], { id: string }>("SELECT id FROM topic_search WHERE topic_search MATCH ?")
          .all('"' + term.replaceAll('"', '""') + '"');
        matchIds = new Set(matched.map((row) => row.id));
      } catch {
        matchIds = new Set();
      }
    }
    const lower = term.toLowerCase();
    const filterTag = filters.tag?.trim().toLowerCase().replace(/^#+/u, "");

    const topics = this.db
      .select()
      .from(tables.topics)
      .where(eq(tables.topics.owner, owner))
      .orderBy(tables.topics.title)
      .all()
      .map((row) => this.mapTopic(row))
      .filter((topic) => {
        if (filters.status && topic.status !== filters.status) return false;
        if (filters.category && topic.category !== filters.category) return false;
        if (filterTag && !topic.tags.includes(filterTag)) return false;
        if (!term) return true;
        if (matchIds.has(topic.id)) return true;
        return `${topic.title} ${topic.summary} ${topic.tags.join(" ")} ${topic.category}`.toLowerCase().includes(lower);
      });

    const ids = topics.map(({ id }) => id);
    const relations = ids.length
      ? this.db
          .select()
          .from(tables.relations)
          .where(and(inArray(tables.relations.fromId, ids), inArray(tables.relations.toId, ids)))
          .all()
          .map((row) => ({
            fromId: row.fromId,
            toId: row.toId,
            relationType: row.relationType as RelationType,
            createdAt: row.createdAt,
          }))
      : [];
    return { topics, relations };
  }

  private progress(id: string) {
    const rows = this.db.select({ done: tables.actions.done }).from(tables.actions).where(eq(tables.actions.topicId, id)).all();
    return rows.length ? Math.round((100 * rows.filter(({ done }) => done).length) / rows.length) : 0;
  }

  detail(owner: string, id: string): Detail {
    const row = this.findTopic(owner, id);
    const topic = this.mapTopic(row);
    const evidence = this.db
      .select({
        messageId: tables.messages.id,
        excerpt: tables.evidence.excerpt,
        conclusion: tables.evidence.conclusion,
        role: tables.messages.role,
        conversation: tables.conversations.title,
      })
      .from(tables.evidence)
      .innerJoin(tables.messages, eq(tables.messages.id, tables.evidence.messageId))
      .innerJoin(tables.conversations, eq(tables.conversations.id, tables.messages.conversationId))
      .where(eq(tables.evidence.topicId, id))
      .all();

    const relRows = this.db
      .select()
      .from(tables.relations)
      .where(or(eq(tables.relations.fromId, id), eq(tables.relations.toId, id)))
      .all();

    const partnerIds = relRows.map((r) => (r.fromId === id ? r.toId : r.fromId));
    const partners = partnerIds.length
      ? new Map(
          this.db
            .select()
            .from(tables.topics)
            .where(and(eq(tables.topics.owner, owner), inArray(tables.topics.id, partnerIds)))
            .all()
            .map((t) => [t.id, t]),
        )
      : new Map<string, typeof tables.topics.$inferSelect>();

    const related: RelatedTopicSummary[] = [];
    for (const r of relRows) {
      const partnerId = r.fromId === id ? r.toId : r.fromId;
      const partner = partners.get(partnerId);
      if (!partner) continue;
      related.push({
        topicId: partner.id,
        title: partner.title,
        status: partner.status,
        category: (categories.includes(partner.category as Category) ? partner.category : "General") as Category,
        relationType: r.relationType as RelationType,
        direction: r.fromId === id ? "outgoing" : "incoming",
      });
    }

    return {
      topic,
      evidence,
      decisions: this.db
        .select({
          id: tables.decisions.id,
          text: tables.decisions.text,
          sourceId: tables.decisions.sourceId,
          createdAt: tables.decisions.createdAt,
        })
        .from(tables.decisions)
        .where(eq(tables.decisions.topicId, id))
        .all(),
      actions: this.db
        .select({
          id: tables.actions.id,
          text: tables.actions.text,
          done: tables.actions.done,
          sourceId: tables.actions.sourceId,
          createdAt: tables.actions.createdAt,
        })
        .from(tables.actions)
        .where(eq(tables.actions.topicId, id))
        .all(),
      events: this.db
        .select({ text: tables.events.text, at: tables.events.at })
        .from(tables.events)
        .where(eq(tables.events.topicId, id))
        .orderBy(tables.events.at)
        .all(),
      relations: related,
    };
  }

  getTopicContext(owner: string, id: string): TopicContext {
    const detail = this.detail(owner, id);
    const neighborIds = [...new Set(detail.relations.map((r) => r.topicId))];
    const neighbors = neighborIds.length
      ? this.db
          .select()
          .from(tables.topics)
          .where(and(eq(tables.topics.owner, owner), inArray(tables.topics.id, neighborIds)))
          .all()
          .map((row) => this.mapTopic(row))
      : [];
    return { detail, neighbors };
  }

  update(owner: string, input: z.infer<typeof updateSchema>): Detail {
    const {
      id,
      title,
      summary,
      category,
      tags,
      status,
      confirmCompletion,
      decision,
      removeDecisionId,
      action,
      completeAction,
      reopenAction,
      removeActionId,
      sourceMessageId,
      expectedVersion,
    } = input;

    return this.db.transaction(() => {
      const topic = this.findTopic(owner, id);
      if (expectedVersion !== undefined && topic.version !== expectedVersion) {
        throw new Error(`Topic version conflict: expected ${expectedVersion}, current is ${topic.version}.`);
      }
      if (status === "Completed" && !confirmCompletion) {
        throw new Error("Explicit confirmation is required to complete a topic.");
      }
      if (
        sourceMessageId &&
        !this.db
          .select()
          .from(tables.occurrences)
          .where(and(eq(tables.occurrences.topicId, id), eq(tables.occurrences.messageId, sourceMessageId)))
          .get()
      ) {
        throw new Error("This source is not linked to the topic.");
      }

      const now = new Date().toISOString();
      const patch: Partial<typeof tables.topics.$inferInsert> = {};
      let modified = false;

      if (title !== undefined && title !== topic.title) {
        patch.title = title;
        this.log(id, `Title updated to "${title}"`);
        modified = true;
      }
      if (summary !== undefined && summary !== topic.summary) {
        patch.summary = summary;
        this.log(id, "Summary updated");
        modified = true;
      }
      if (category !== undefined && category !== topic.category) {
        patch.category = category;
        this.log(id, `Category changed to ${category}`);
        modified = true;
      }
      if (tags !== undefined) {
        const serialized = JSON.stringify([...new Set(tags)]);
        if (serialized !== topic.tags) {
          patch.tags = serialized;
          this.log(id, "Tags updated");
          modified = true;
        }
      }
      if (status && status !== topic.status) {
        patch.status = status;
        this.log(id, `Status changed from ${topic.status} to ${status}`);
        modified = true;
      }

      if (decision) {
        this.db.insert(tables.decisions).values({ id: uuid(), topicId: id, sourceId: sourceMessageId, text: decision, createdAt: now }).run();
        this.log(id, "Decision added");
        modified = true;
      }
      if (removeDecisionId) {
        const res = this.db
          .delete(tables.decisions)
          .where(and(eq(tables.decisions.topicId, id), eq(tables.decisions.id, removeDecisionId)))
          .run();
        if (!res.changes) throw new Error("Decision not found.");
        this.log(id, "Decision removed");
        modified = true;
      }
      if (action) {
        this.db
          .insert(tables.actions)
          .values({ id: uuid(), topicId: id, sourceId: sourceMessageId, text: action, done: false, createdAt: now })
          .run();
        this.log(id, "Milestone added");
        modified = true;
      }
      if (completeAction) {
        const row = this.db
          .select()
          .from(tables.actions)
          .where(and(eq(tables.actions.topicId, id), eq(tables.actions.id, completeAction)))
          .get();
        if (!row) throw new Error("Milestone not found.");
        if (!row.done) {
          this.db.update(tables.actions).set({ done: true }).where(eq(tables.actions.id, completeAction)).run();
          this.log(id, "Milestone completed");
          modified = true;
        }
      }
      if (reopenAction) {
        const row = this.db
          .select()
          .from(tables.actions)
          .where(and(eq(tables.actions.topicId, id), eq(tables.actions.id, reopenAction)))
          .get();
        if (!row) throw new Error("Milestone not found.");
        if (row.done) {
          this.db.update(tables.actions).set({ done: false }).where(eq(tables.actions.id, reopenAction)).run();
          this.log(id, "Milestone reopened");
          modified = true;
        }
      }
      if (removeActionId) {
        const res = this.db
          .delete(tables.actions)
          .where(and(eq(tables.actions.topicId, id), eq(tables.actions.id, removeActionId)))
          .run();
        if (!res.changes) throw new Error("Milestone not found.");
        this.log(id, "Milestone removed");
        modified = true;
      }

      if (modified) {
        this.db
          .update(tables.topics)
          .set({ ...patch, updatedAt: now, version: topic.version + 1 })
          .where(eq(tables.topics.id, id))
          .run();
      }
      return this.detail(owner, id);
    });
  }

  linkTopics(owner: string, fromId: string, toId: string, relationType: RelationType = "related"): View {
    if (fromId === toId) throw new Error("Choose two different topics.");
    this.db.transaction(() => {
      const fromTopic = this.findTopic(owner, fromId);
      const toTopic = this.findTopic(owner, toId);
      const [left, right] = relationType === "related" ? [fromId, toId].sort() : [fromId, toId];
      const now = new Date().toISOString();
      const existing = this.db
        .select()
        .from(tables.relations)
        .where(and(eq(tables.relations.fromId, left), eq(tables.relations.toId, right)))
        .get();
      if (existing) {
        this.db
          .update(tables.relations)
          .set({ relationType })
          .where(and(eq(tables.relations.fromId, left), eq(tables.relations.toId, right)))
          .run();
      } else {
        this.db.insert(tables.relations).values({ fromId: left, toId: right, relationType, createdAt: now }).run();
      }
      this.log(fromId, `Linked (${relationType}) to ${toTopic.title}`);
      this.log(toId, `Linked (${relationType}) with ${fromTopic.title}`);
    });
    return this.list(owner);
  }

  unlinkTopics(owner: string, fromId: string, toId: string): View {
    if (fromId === toId) throw new Error("Choose two different topics.");
    this.db.transaction(() => {
      const fromTopic = this.findTopic(owner, fromId);
      const toTopic = this.findTopic(owner, toId);
      this.db
        .delete(tables.relations)
        .where(
          or(
            and(eq(tables.relations.fromId, fromId), eq(tables.relations.toId, toId)),
            and(eq(tables.relations.fromId, toId), eq(tables.relations.toId, fromId)),
          ),
        )
        .run();
      this.log(fromId, `Unlinked from ${toTopic.title}`);
      this.log(toId, `Unlinked from ${fromTopic.title}`);
    });
    return this.list(owner);
  }

  backup(owner: string) {
    return this.db.transaction(() => {
      const view = this.list(owner);
      const conversations = this.db
        .select()
        .from(tables.conversations)
        .where(eq(tables.conversations.owner, owner))
        .all()
        .map(({ id, title, sourceFormat, importedAt }) => ({
          id,
          title,
          sourceFormat,
          importedAt,
          messages: this.db
            .select()
            .from(tables.messages)
            .where(eq(tables.messages.conversationId, id))
            .orderBy(tables.messages.position)
            .all(),
        }));
      const ids = view.topics.map(({ id }) => id);
      return {
        version: 2,
        exportedAt: new Date().toISOString(),
        conversations,
        relations: view.relations,
        topics: view.topics.map(({ id }) => this.detail(owner, id)),
        occurrences: ids.length
          ? this.db.select().from(tables.occurrences).where(inArray(tables.occurrences.topicId, ids)).all()
          : [],
      };
    });
  }

  restore(owner: string, rawBackup: unknown, mode: "merge" | "replace" = "merge") {
    const parsed: BackupPayload = backupSchema.parse(rawBackup);
    let importedTopics = 0;
    let importedConversations = 0;

    this.db.transaction(() => {
      if (mode === "replace") {
        this.db.delete(tables.drafts).where(eq(tables.drafts.owner, owner)).run();
        this.db.delete(tables.topics).where(eq(tables.topics.owner, owner)).run();
        this.db.delete(tables.conversations).where(eq(tables.conversations.owner, owner)).run();
      }

      const now = new Date().toISOString();
      const messageMap = new Map<string, string>();
      const topicMap = new Map<string, string>();

      for (const conv of parsed.conversations) {
        const newConvId = uuid();
        this.db
          .insert(tables.conversations)
          .values({
            id: newConvId,
            owner,
            title: conv.title,
            sourceFormat: conv.sourceFormat ?? "backup",
            importedAt: conv.importedAt || now,
          })
          .run();
        importedConversations++;
        for (const msg of conv.messages) {
          const newMsgId = uuid();
          messageMap.set(msg.id, newMsgId);
          this.db
            .insert(tables.messages)
            .values({
              id: newMsgId,
              conversationId: newConvId,
              position: msg.position,
              role: msg.role,
              content: msg.content,
              createdAt: msg.createdAt || now,
            })
            .run();
        }
      }

      for (const entry of parsed.topics) {
        const t = entry.topic;
        const newTopicId = uuid();
        topicMap.set(t.id, newTopicId);
        this.db
          .insert(tables.topics)
          .values({
            id: newTopicId,
            owner,
            title: t.title,
            summary: t.summary,
            status: t.status,
            category: t.category ?? "General",
            tags: JSON.stringify(t.tags ?? []),
            createdAt: t.createdAt || now,
            updatedAt: t.updatedAt || now,
            version: t.version ?? 1,
          })
          .run();
        importedTopics++;

        for (const ev of entry.evidence) {
          const mappedMsgId = messageMap.get(ev.messageId);
          if (!mappedMsgId) continue;
          this.db.insert(tables.occurrences).values({ topicId: newTopicId, messageId: mappedMsgId }).onConflictDoNothing().run();
          this.db
            .insert(tables.evidence)
            .values({
              id: uuid(),
              topicId: newTopicId,
              messageId: mappedMsgId,
              excerpt: ev.excerpt,
              conclusion: ev.conclusion ?? null,
            })
            .run();
        }
        for (const dec of entry.decisions) {
          this.db
            .insert(tables.decisions)
            .values({
              id: uuid(),
              topicId: newTopicId,
              sourceId: dec.sourceId ? (messageMap.get(dec.sourceId) ?? null) : null,
              text: dec.text,
              createdAt: dec.createdAt || now,
            })
            .run();
        }
        for (const act of entry.actions) {
          this.db
            .insert(tables.actions)
            .values({
              id: uuid(),
              topicId: newTopicId,
              sourceId: act.sourceId ? (messageMap.get(act.sourceId) ?? null) : null,
              text: act.text,
              done: act.done,
              createdAt: act.createdAt || now,
            })
            .run();
        }
        for (const evt of entry.events) {
          this.db.insert(tables.events).values({ id: uuid(), topicId: newTopicId, text: evt.text, at: evt.at }).run();
        }
        this.log(newTopicId, `Restored from backup (${mode})`);
      }

      for (const occ of parsed.occurrences) {
        const tId = topicMap.get(occ.topicId);
        const mId = messageMap.get(occ.messageId);
        if (tId && mId) {
          this.db.insert(tables.occurrences).values({ topicId: tId, messageId: mId }).onConflictDoNothing().run();
        }
      }

      for (const rel of parsed.relations) {
        const fromId = topicMap.get(rel.fromId);
        const toId = topicMap.get(rel.toId);
        if (fromId && toId && fromId !== toId) {
          this.db
            .insert(tables.relations)
            .values({
              fromId,
              toId,
              relationType: rel.relationType ?? "related",
              createdAt: rel.createdAt || now,
            })
            .onConflictDoNothing()
            .run();
        }
      }
    });

    return { importedTopics, importedConversations, view: this.list(owner) };
  }

  remove(owner: string, id?: string) {
    this.db.transaction(() => {
      if (id) {
        this.findTopic(owner, id);
        this.db.delete(tables.topics).where(and(eq(tables.topics.owner, owner), eq(tables.topics.id, id))).run();
        return;
      }
      this.db.delete(tables.drafts).where(eq(tables.drafts.owner, owner)).run();
      this.db.delete(tables.topics).where(eq(tables.topics.owner, owner)).run();
      this.db.delete(tables.conversations).where(eq(tables.conversations.owner, owner)).run();
    });
    return this.list(owner);
  }

  merge(owner: string, fromId: string, toId: string) {
    if (fromId === toId) throw new Error("Choose two different topics.");
    this.db.transaction(() => {
      const source = this.findTopic(owner, fromId);
      const dest = this.findTopic(owner, toId);
      const now = new Date().toISOString();
      const mergedTags = [...new Set([...parseTags(dest.tags), ...parseTags(source.tags)])].slice(0, 15);
      this.db
        .update(tables.topics)
        .set({ tags: JSON.stringify(mergedTags), updatedAt: now, version: dest.version + 1 })
        .where(eq(tables.topics.id, toId))
        .run();

      for (const row of this.db.select().from(tables.occurrences).where(eq(tables.occurrences.topicId, fromId)).all()) {
        this.db.insert(tables.occurrences).values({ ...row, topicId: toId }).onConflictDoNothing().run();
      }
      for (const table of [tables.evidence, tables.decisions, tables.actions, tables.events]) {
        this.db.update(table).set({ topicId: toId }).where(eq(table.topicId, fromId)).run();
      }
      for (const row of this.db
        .select()
        .from(tables.relations)
        .where(or(eq(tables.relations.fromId, fromId), eq(tables.relations.toId, fromId)))
        .all()) {
        const other = row.fromId === fromId ? row.toId : row.fromId;
        if (other === toId) continue;
        const [first, second] = row.relationType === "related"
          ? [toId, other].sort()
          : row.fromId === fromId
            ? [toId, other]
            : [other, toId];
        this.db
          .insert(tables.relations)
          .values({ fromId: first, toId: second, relationType: row.relationType, createdAt: row.createdAt || now })
          .onConflictDoNothing()
          .run();
      }
      this.db.delete(tables.topics).where(eq(tables.topics.id, fromId)).run();
      this.log(toId, `Merged topic: ${source.title}`);
    });
    return this.detail(owner, toId);
  }
}
