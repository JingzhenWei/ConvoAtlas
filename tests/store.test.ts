import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import Database from "better-sqlite3";
import { describe, expect, test } from "vitest";
import { computeTitleSimilarity, extract, parseTranscript, sample } from "../src/domain.js";
import { computeRecallAtK, computeSetPRF1 } from "../src/research.js";
import { AtlasStore } from "../src/store.js";

describe("topic lifecycle and provenance", () => {
  test("opens a persistent database, confirms exactly once and preserves sources across imports", () => {
    const directory = mkdtempSync(join(tmpdir(), "convoatlas-"));
    const path = join(directory, "atlas.sqlite");
    let store = new AtlasStore(path);
    try {
      const draft = store.preview("alice", sample);
      expect(draft.proposals).toHaveLength(2);
      expect(store.listDrafts("alice")).toHaveLength(1);
      expect(store.list("alice").topics).toHaveLength(0);
      expect(() => store.confirm("bob", draft.id, [{ index: 0 }])).toThrow("not found");
      expect(() => store.confirm("alice", draft.id, [{ index: 8 }])).toThrow("Unknown proposal");
      expect(store.backup("alice").conversations).toHaveLength(0);
      const selection = [{ index: 0 }, { index: 1 }];
      const first = store.confirm("alice", draft.id, selection);
      expect(first.relations).toHaveLength(1);
      expect(store.listDrafts("alice")).toHaveLength(0);
      expect(store.confirm("alice", draft.id, selection.toReversed())).toEqual(first);
      expect(() => store.confirm("alice", draft.id, [{ index: 1 }])).toThrow("different selections");
      store.close();
      store = new AtlasStore(path);
      const [documentation] = store.list("alice", "document").topics;
      expect(store.detail("alice", documentation.id).evidence).toHaveLength(2);
      const followup = store.preview("alice", parseTranscript(JSON.stringify(sample), "json"));
      expect(followup.proposals[0].duplicates[0].id).toBe(documentation.id);
      store.confirm("alice", followup.id, [{ index: 0, mergeInto: documentation.id }]);
      const detail = store.detail("alice", documentation.id);
      expect(detail.evidence).toHaveLength(4);
      expect(detail.evidence.every((item) => Boolean(item.messageId && item.excerpt))).toBe(true);
      expect(store.backup("alice").occurrences).toHaveLength(6);
    } finally {
      store.close();
      rmSync(directory, { recursive: true, force: true });
    }
  });

  test("isolates owners, gates completion, merges provenance and deletes owned records", () => {
    const store = new AtlasStore(":memory:");
    try {
      const alice = store.preview("alice", sample);
      const bob = store.preview("bob", sample);
      const [first, second] = store.confirm("alice", alice.id, [{ index: 0 }, { index: 1 }]).topics;
      const [third] = store.confirm("bob", bob.id, [{ index: 0 }]).topics;
      expect(() => store.detail("bob", first.id)).toThrow();
      expect(() => store.update("bob", { id: first.id, status: "Active" })).toThrow();
      expect(() => store.merge("alice", first.id, third.id)).toThrow();
      expect(() => store.remove("bob", first.id)).toThrow();
      expect(() => store.update("alice", { id: first.id, status: "Completed" })).toThrow("confirmation");
      const sourceMessageId = store.detail("alice", first.id).evidence[0].messageId;
      const detail = store.update("alice", { id: first.id, action: "Verify", decision: "Ship", sourceMessageId });
      expect(detail.decisions[0].sourceId).toBe(sourceMessageId);
      expect(detail.topic.progress).toBe(0);
      expect(
        store.update("alice", { id: first.id, completeAction: detail.actions[0].id, status: "Completed", confirmCompletion: true })
          .topic.progress,
      ).toBe(100);
      const merged = store.merge("alice", first.id, second.id);
      expect(merged.evidence).toHaveLength(4);
      expect(merged.decisions[0].text).toBe("Ship");
      expect(merged.actions[0].done).toBe(true);
      expect(store.list("alice").relations).toHaveLength(0);
      expect(store.remove("alice").topics).toEqual([]);
      expect(store.backup("alice").conversations).toEqual([]);
      expect(store.list("bob").topics.map(({ id }) => id)).toEqual([third.id]);
    } finally {
      store.close();
    }
  });

  test("accepts sourced candidates and requires all their message indexes to exist", () => {
    const store = new AtlasStore(":memory:");
    try {
      expect(() => store.preview("alice", sample, [{ title: "Invalid citation", messageIndexes: [99] }])).toThrow("must cite");
      const draft = store.preview("alice", sample, [
        { title: "Release launch", messageIndexes: [0, 2], conclusion: "Prepare launch docs and verify imports." },
      ]);
      const [topic] = store.confirm("alice", draft.id, [{ index: 0 }]).topics;
      expect(store.detail("alice", topic.id).evidence.map((item) => item.conclusion)).toEqual([
        "Prepare launch docs and verify imports.",
        "Prepare launch docs and verify imports.",
      ]);
    } finally {
      store.close();
    }
  });

  test("migrates V0.1.0 SQLite databases to V0.2.0 cleanly without data loss", () => {
    const directory = mkdtempSync(join(tmpdir(), "convoatlas-mig-"));
    const path = join(directory, "legacy.sqlite");
    const legacy = new Database(path);
    legacy.exec(readFileSync(new URL("../migrations/001-initial.sql", import.meta.url), "utf8"));
    legacy.prepare("INSERT INTO conversations(id, owner, title) VALUES (?, ?, ?)").run("c1", "alice", "Legacy Chat");
    legacy.prepare("INSERT INTO messages(id, conversation_id, position, role, content) VALUES (?, ?, ?, ?, ?)").run(
      "m1",
      "c1",
      0,
      "user",
      "Legacy content",
    );
    legacy.prepare("INSERT INTO topics(id, owner, title, summary, status) VALUES (?, ?, ?, ?, ?)").run(
      "t1",
      "alice",
      "Legacy Topic",
      "Legacy summary",
      "Active",
    );
    legacy.prepare("INSERT INTO occurrences(topic_id, message_id) VALUES (?, ?)").run("t1", "m1");
    legacy.prepare("INSERT INTO evidence(id, topic_id, message_id, excerpt, conclusion) VALUES (?, ?, ?, ?, ?)").run(
      "e1",
      "t1",
      "m1",
      "Legacy content",
      null,
    );
    legacy.close();

    const store = new AtlasStore(path);
    try {
      const view = store.list("alice", "Legacy");
      expect(view.topics).toHaveLength(1);
      expect(view.topics[0].category).toBe("General");
      expect(view.topics[0].tags).toEqual([]);
      expect(view.topics[0].version).toBe(1);
      const updated = store.update("alice", { id: "t1", tags: ["migrated"], category: "Architecture", expectedVersion: 1 });
      expect(updated.topic.version).toBe(2);
      expect(store.list("alice", "migrated").topics).toHaveLength(1);
    } finally {
      store.close();
      rmSync(directory, { recursive: true, force: true });
    }
  });

  test("extracts multilingual CJK/EN topics, cues, duplicates, and typed relations", () => {
    const store = new AtlasStore(":memory:");
    try {
      const zhText = [
        "User: 主题: 对话主题提取\n需要支持中文和英文混合对话。\n决定: 采用二元组匹配\n待办: 编写单元测试\n#nlp",
        "Assistant: 主题: 知识图谱渲染\n支持缩放与拖拽交互。\n#graph",
      ].join("\n\n");
      const transcript = parseTranscript(zhText, "text");
      const extracted = extract(transcript);
      expect(extracted).toHaveLength(2);
      expect(extracted[0].suggestedDecisions).toEqual(["采用二元组匹配"]);
      expect(extracted[0].suggestedActions).toEqual(["编写单元测试"]);
      expect(extracted[0].tags).toContain("nlp");

      const draft = store.preview("alice", transcript);
      const view = store.confirm("alice", draft.id, [
        {
          index: 0,
          includeDecisions: extracted[0].suggestedDecisions,
          includeActions: extracted[0].suggestedActions,
        },
        { index: 1 },
      ]);
      expect(view.topics).toHaveLength(2);
      expect(store.list("alice", "对话").topics).toHaveLength(1);

      const sim = computeTitleSimilarity("对话主题提取方案", "对话主题提取");
      expect(sim?.score).toBeGreaterThanOrEqual(0.7);

      const [t1, t2] = view.topics;
      store.linkTopics("alice", t1.id, t2.id, "depends_on");
      const ctx = store.getTopicContext("alice", t1.id);
      expect(ctx.detail.relations.some((r) => r.topicId === t2.id && r.relationType === "depends_on")).toBe(true);
      expect(ctx.neighbors.map((n) => n.id)).toContain(t2.id);

      store.unlinkTopics("alice", t1.id, t2.id);
      expect(store.detail("alice", t1.id).relations).toHaveLength(0);
    } finally {
      store.close();
    }
  });

  test("supports metadata editing, version conflict detection, milestone reopen/remove, and backup restore isolation", () => {
    const store = new AtlasStore(":memory:");
    try {
      const draft = store.preview("alice", sample);
      const [t1] = store.confirm("alice", draft.id, [{ index: 0 }, { index: 1 }]).topics;

      const d1 = store.update("alice", {
        id: t1.id,
        title: "Updated Docs",
        summary: "Updated summary",
        category: "Documentation",
        tags: ["docs", "v2"],
        action: "Publish guide",
        decision: "Use MIT",
        expectedVersion: 1,
      });
      expect(d1.topic.version).toBe(2);
      expect(() => store.update("alice", { id: t1.id, title: "Stale", expectedVersion: 1 })).toThrow("conflict");

      const d2 = store.update("alice", { id: t1.id, completeAction: d1.actions[0].id });
      expect(d2.topic.progress).toBe(100);
      const d3 = store.update("alice", { id: t1.id, reopenAction: d1.actions[0].id });
      expect(d3.topic.progress).toBe(0);
      const d4 = store.update("alice", { id: t1.id, removeActionId: d1.actions[0].id, removeDecisionId: d1.decisions[0].id });
      expect(d4.actions).toHaveLength(0);
      expect(d4.decisions).toHaveLength(0);

      const backup = store.backup("alice");
      // Restore Alice's backup into Bob's workspace (must stay completely isolated from Alice)
      const restored = store.restore("bob", backup, "merge");
      expect(restored.importedTopics).toBe(2);
      expect(restored.importedConversations).toBe(1);
      expect(store.list("bob").topics).toHaveLength(2);
      expect(store.list("bob").topics[0].id).not.toBe(t1.id);
      expect(store.list("alice").topics).toHaveLength(2);

      // Replace mode wipes Bob's old topics and replaces cleanly
      const replaced = store.restore("bob", backup, "replace");
      expect(replaced.view.topics).toHaveLength(2);
    } finally {
      store.close();
    }
  });

  test("computes research evaluation baseline metrics accurately", () => {
    const prf = computeSetPRF1(["Documentation", "Release testing", "Extra"], ["Documentation", "Release testing"]);
    expect(prf.precision).toBeCloseTo(0.6667, 3);
    expect(prf.recall).toBe(1);
    expect(prf.f1).toBe(0.8);
    expect(computeRecallAtK(["A", "B", "C"], ["B", "D"], 2)).toBe(0.5);
    expect(computeSetPRF1([], [])).toEqual({ precision: 1, recall: 1, f1: 1 });
  });
});
