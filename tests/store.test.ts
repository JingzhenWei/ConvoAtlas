import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { parseTranscript, sample } from "../src/domain.js";
import { AtlasStore } from "../src/store.js";

describe("topic lifecycle and provenance", () => {
  test("opens a persistent database, confirms exactly once and preserves sources across imports", () => {
    const directory = mkdtempSync(join(tmpdir(), "convoatlas-"));
    const path = join(directory, "atlas.sqlite");
    let store = new AtlasStore(path);
    try {
      const draft = store.preview("alice", sample);
      expect(draft.proposals).toHaveLength(2);
      expect(store.list("alice").topics).toHaveLength(0);
      expect(() => store.confirm("bob", draft.id, [{ index: 0 }])).toThrow("not found");
      expect(() => store.confirm("alice", draft.id, [{ index: 8 }])).toThrow("Unknown proposal");
      expect(store.backup("alice").conversations).toHaveLength(0);
      const selection = [{ index: 0 }, { index: 1 }];
      const first = store.confirm("alice", draft.id, selection);
      expect(first.relations).toHaveLength(1);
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
      expect(store.update("alice", { id: first.id, completeAction: detail.actions[0].id, status: "Completed", confirmCompletion: true }).topic.progress).toBe(100);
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
      const draft = store.preview("alice", sample, [{ title: "Release launch", messageIndexes: [0, 2], conclusion: "Prepare launch docs and verify imports." }]);
      const [topic] = store.confirm("alice", draft.id, [{ index: 0 }]).topics;
      expect(store.detail("alice", topic.id).evidence.map((item) => item.conclusion)).toEqual([
        "Prepare launch docs and verify imports.", "Prepare launch docs and verify imports.",
      ]);
    } finally {
      store.close();
    }
  });
});
