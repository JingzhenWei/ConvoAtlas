import { randomUUID as uuid } from "node:crypto";
import { mkdirSync, readFileSync } from "node:fs";
import { dirname } from "node:path";
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { and, eq, inArray, or } from "drizzle-orm";
import type { z } from "zod";
import { extract, normalizedTitle, type Candidate, type Detail, type Draft, type Transcript, type View, type updateSchema } from "./domain.js";
import * as tables from "./schema.js";

export class AtlasStore {
  private readonly sqlite;
  private readonly db;

  constructor(path: string) {
    if (path !== ":memory:") mkdirSync(dirname(path), { recursive: true });
    this.sqlite = new Database(path);
    this.db = drizzle(this.sqlite);
    this.sqlite.exec("PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL; PRAGMA busy_timeout = 5000;");
    this.sqlite.exec(readFileSync(new URL("../migrations/001-initial.sql", import.meta.url), "utf8"));
  }

  close() {
    this.sqlite.close();
  }

  private findTopic(owner: string, id: string) {
    const topic = this.db.select().from(tables.topics).where(and(eq(tables.topics.owner, owner), eq(tables.topics.id, id))).get();
    if (!topic) throw new Error("Topic not found.");
    return topic;
  }

  preview(owner: string, transcript: Transcript, candidates?: Candidate[]): Draft {
    const { topics } = this.list(owner);
    const draft = {
      id: uuid(),
      transcript,
      proposals: extract(transcript, candidates).map((candidate) => {
        const key = normalizedTitle(candidate.title);
        return {
          ...candidate,
          duplicates: topics.filter((topic) => {
            const previous = normalizedTitle(topic.title);
            if (!key || !previous) return topic.title === candidate.title;
            if (key === previous) return true;
            const left = new Set(key.split(" "));
            const right = new Set(previous.split(" "));
            const overlap = [...left].filter((word) => right.has(word)).length;
            return overlap >= 2 && overlap / new Set([...left, ...right]).size >= 0.6;
          }).slice(0, 5).map(({ id, title }) => ({ id, title })),
        };
      }),
    };
    this.db.insert(tables.drafts).values({ id: draft.id, owner, payload: JSON.stringify(draft) }).run();
    return draft;
  }

  discard(owner: string, draftId: string) {
    this.db.delete(tables.drafts).where(and(eq(tables.drafts.owner, owner), eq(tables.drafts.id, draftId))).run();
  }

  confirm(owner: string, draftId: string, choices: { index: number; mergeInto?: string }[]): View {
    this.sqlite.exec("BEGIN IMMEDIATE");
    try {
      const row = this.db.select().from(tables.drafts).where(and(eq(tables.drafts.owner, owner), eq(tables.drafts.id, draftId))).get();
      if (!row) throw new Error("Import draft not found.");
      const confirmation = JSON.stringify([...choices].sort((a, b) => a.index - b.index));
      if (row.confirmed !== null && row.confirmed !== confirmation) {
        throw new Error("This draft was already confirmed with different selections.");
      }
      if (row.confirmed === null) this.saveDraft(owner, JSON.parse(row.payload) as Draft, choices, confirmation);
      this.sqlite.exec("COMMIT");
    } catch (error) {
      this.sqlite.exec("ROLLBACK");
      throw error;
    }
    return this.list(owner);
  }

  private saveDraft(owner: string, draft: Draft, choices: { index: number; mergeInto?: string }[], confirmation: string) {
    if (new Set(choices.map(({ index }) => index)).size !== choices.length) throw new Error("Select each proposal once.");
    const conversationId = uuid();
    this.db.insert(tables.conversations).values({ id: conversationId, owner, title: draft.transcript.title }).run();
    const messages = draft.transcript.messages.map((message, position) => ({ ...message, id: uuid(), position, conversationId }));
    for (const message of messages) this.db.insert(tables.messages).values(message).run();

    const topicIds = new Set<string>();
    for (const { index, mergeInto } of choices) {
      const proposal = draft.proposals[index];
      if (!proposal) throw new Error("Unknown proposal.");
      const id = mergeInto ? this.findTopic(owner, mergeInto).id : uuid();
      if (!mergeInto) {
        this.db.insert(tables.topics).values({
          id, owner, title: proposal.title, status: "Inbox",
          summary: (proposal.conclusion ?? messages[proposal.messageIndexes[0]].content).slice(0, 500),
        }).run();
      }
      topicIds.add(id);
      for (const messageIndex of proposal.messageIndexes) {
        const message = messages[messageIndex];
        this.db.insert(tables.occurrences).values({ topicId: id, messageId: message.id }).onConflictDoNothing().run();
        this.db.insert(tables.evidence).values({
          id: uuid(), topicId: id, messageId: message.id, excerpt: message.content.slice(0, 800), conclusion: proposal.conclusion,
        }).run();
      }
      this.log(id, mergeInto ? "New conversation linked" : "Created from confirmed import");
    }
    const ids = [...topicIds].sort();
    for (const [index, fromId] of ids.entries()) {
      for (const toId of ids.slice(index + 1)) this.db.insert(tables.relations).values({ fromId, toId }).onConflictDoNothing().run();
    }
    this.db.update(tables.drafts).set({ confirmed: confirmation, payload: "{}" }).where(eq(tables.drafts.id, draft.id)).run();
  }

  private log(topicId: string, text: string) {
    this.db.insert(tables.events).values({ id: uuid(), topicId, text, at: new Date().toISOString() }).run();
  }

  list(owner: string, query = ""): View {
    const term = query.trim();
    const matched = [...term].length >= 3
      ? this.sqlite.prepare<[string], { id: string }>("SELECT id FROM topic_search WHERE topic_search MATCH ?").all('"' + term.replaceAll('"', '""') + '"')
      : [];
    const matchIds = new Set(matched.map((row) => row.id));
    const lower = term.toLowerCase();
    const topics = this.db.select().from(tables.topics).where(eq(tables.topics.owner, owner)).orderBy(tables.topics.title).all()
      .filter((row) => !term || matchIds.has(row.id) || ([...term].length < 3 && (row.title + " " + row.summary).toLowerCase().includes(lower)))
      .map(({ id, title, status, summary }) => ({ id, title, status, summary, progress: this.progress(id) }));
    const ids = topics.map(({ id }) => id);
    const relations = ids.length ? this.db.select().from(tables.relations)
      .where(and(inArray(tables.relations.fromId, ids), inArray(tables.relations.toId, ids))).all() : [];
    return { topics, relations };
  }

  private progress(id: string) {
    const rows = this.db.select({ done: tables.actions.done }).from(tables.actions).where(eq(tables.actions.topicId, id)).all();
    return rows.length ? Math.round(100 * rows.filter(({ done }) => done).length / rows.length) : 0;
  }

  detail(owner: string, id: string): Detail {
    const { title, summary, status } = this.findTopic(owner, id);
    const evidence = this.db.select({
      messageId: tables.messages.id, excerpt: tables.evidence.excerpt, conclusion: tables.evidence.conclusion,
      role: tables.messages.role, conversation: tables.conversations.title,
    }).from(tables.evidence)
      .innerJoin(tables.messages, eq(tables.messages.id, tables.evidence.messageId))
      .innerJoin(tables.conversations, eq(tables.conversations.id, tables.messages.conversationId))
      .where(eq(tables.evidence.topicId, id)).all();
    return {
      topic: { id, title, summary, status, progress: this.progress(id) }, evidence,
      decisions: this.db.select().from(tables.decisions).where(eq(tables.decisions.topicId, id)).all(),
      actions: this.db.select().from(tables.actions).where(eq(tables.actions.topicId, id)).all(),
      events: this.db.select().from(tables.events).where(eq(tables.events.topicId, id)).orderBy(tables.events.at).all(),
    };
  }

  update(owner: string, input: z.infer<typeof updateSchema>) {
    const { id, status, confirmCompletion, decision, action, completeAction, sourceMessageId } = input;
    return this.db.transaction(() => {
      const topic = this.findTopic(owner, id);
      if (status === "Completed" && !confirmCompletion) throw new Error("Explicit confirmation is required to complete a topic.");
      if (sourceMessageId && !this.db.select().from(tables.occurrences)
        .where(and(eq(tables.occurrences.topicId, id), eq(tables.occurrences.messageId, sourceMessageId))).get()) {
        throw new Error("This source is not linked to the topic.");
      }
      if (status && status !== topic.status) {
        this.db.update(tables.topics).set({ status }).where(eq(tables.topics.id, id)).run();
        this.log(id, `Status changed from ${topic.status} to ${status}`);
      }
      if (decision) {
        this.db.insert(tables.decisions).values({ id: uuid(), topicId: id, sourceId: sourceMessageId, text: decision }).run();
        this.log(id, "Decision added");
      }
      if (action) {
        this.db.insert(tables.actions).values({ id: uuid(), topicId: id, sourceId: sourceMessageId, text: action, done: false }).run();
        this.log(id, "Milestone added");
      }
      if (completeAction) {
        const row = this.db.select().from(tables.actions).where(and(eq(tables.actions.topicId, id), eq(tables.actions.id, completeAction))).get();
        if (!row) throw new Error("Milestone not found.");
        if (!row.done) {
          this.db.update(tables.actions).set({ done: true }).where(eq(tables.actions.id, completeAction)).run();
          this.log(id, "Milestone completed");
        }
      }
      return this.detail(owner, id);
    });
  }

  backup(owner: string) {
    return this.db.transaction(() => {
      const view = this.list(owner);
      const conversations = this.db.select().from(tables.conversations).where(eq(tables.conversations.owner, owner)).all()
        .map(({ id, title }) => ({
          id, title, messages: this.db.select().from(tables.messages).where(eq(tables.messages.conversationId, id))
            .orderBy(tables.messages.position).all(),
        }));
      const ids = view.topics.map(({ id }) => id);
      return {
        version: 1, exportedAt: new Date().toISOString(), conversations, relations: view.relations,
        topics: view.topics.map(({ id }) => this.detail(owner, id)),
        occurrences: ids.length ? this.db.select().from(tables.occurrences).where(inArray(tables.occurrences.topicId, ids)).all() : [],
      };
    });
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
      this.findTopic(owner, toId);
      for (const row of this.db.select().from(tables.occurrences).where(eq(tables.occurrences.topicId, fromId)).all()) {
        this.db.insert(tables.occurrences).values({ ...row, topicId: toId }).onConflictDoNothing().run();
      }
      for (const table of [tables.evidence, tables.decisions, tables.actions, tables.events]) {
        this.db.update(table).set({ topicId: toId }).where(eq(table.topicId, fromId)).run();
      }
      for (const row of this.db.select().from(tables.relations).where(or(eq(tables.relations.fromId, fromId), eq(tables.relations.toId, fromId))).all()) {
        const other = row.fromId === fromId ? row.toId : row.fromId;
        if (other === toId) continue;
        const [first, second] = [toId, other].sort();
        this.db.insert(tables.relations).values({ fromId: first, toId: second }).onConflictDoNothing().run();
      }
      this.db.delete(tables.topics).where(eq(tables.topics.id, fromId)).run();
      this.log(toId, `Merged topic: ${source.title}`);
    });
    return this.detail(owner, toId);
  }
}
