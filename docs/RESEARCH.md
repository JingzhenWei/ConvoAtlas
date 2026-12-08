# ConvoAtlas Research & Evaluation Extensions

ConvoAtlas V0.2.0 reserves lightweight, zero-runtime-overhead extension points (`src/research.ts`) to support reproducible research without destabilizing the production MCP workspace.

## 1. Research Directions & Extension Interfaces

| Research Area | Extension Surface | Built-in V0.2.0 Baseline |
| --- | --- | --- |
| **Long Conversation Topic Segmentation** | `TopicSegmenter` (`src/research.ts`) | Deterministic heading/turn grouping (`extract` in `src/domain.ts`) |
| **LLM-based Knowledge Extraction** | `candidateSchema` (`messageIndexes`, `conclusion`, `suggestedDecisions`, `suggestedActions`) | Rule-based cue extraction (`Decision:`, `Action:`, `TODO:`, `决定:`, `待办:`) |
| **Agent Memory** | `get_topic_context` & `search_topics` (`src/mcp.ts`) | Owner-scoped persistent SQLite store + FTS5 trigram index |
| **Retrieval-Augmented Generation (RAG)** | `RetrievalBenchmarkCase` + message-level `evidence` citations | Lexical FTS5 trigram + substring/CJK fallback |
| **Knowledge Graph Construction** | `relations` (`related`, `depends_on`, `blocks`, `part_of`, `supersedes`) | Co-occurrence links + manual typed edge authoring |
| **Human-Computer Interaction (HCI)** | Review Queue (`confirm_import` / `dismiss_import`), confirmation gates | Explicit human-in-the-loop review before persistence |
| **Information Retrieval (IR)** | `computeSetPRF1`, `computeRecallAtK` (`src/research.ts`) | Trigram FTS5 over `title`, `summary`, `tags`, `category` |

## 2. Dataset Specification (Synthetic / Anonymized Format)

Recommended JSONL benchmark record for segmentation and extraction experiments:

```json
{
  "id": "conv-001",
  "transcript": {
    "title": "Architecture Planning",
    "messages": [
      { "role": "user", "content": "Topic: Storage\nEvaluate SQLite WAL mode." }
    ]
  },
  "goldTopics": [
    {
      "title": "Storage",
      "messageIndexes": [0],
      "decisions": [],
      "actions": []
    }
  ]
}
```

> Never include unredacted private user conversations in shared benchmark datasets.

## 3. Standard Evaluation Metrics

All experiments should report:
1. **Precision / Recall / F1 Score:** Set-level and span-level topic boundary & extraction accuracy (`computeSetPRF1`).
2. **Retrieval Recall@K:** Fraction of ground-truth topics retrieved within the top-K `search_topics` results (`computeRecallAtK`).
3. **Latency (ms):** End-to-end segmentation, indexing, and query latency (p50 / p95).
4. **Token Cost:** Input/output tokens consumed when pairing `TopicSegmenter` with an external LLM candidate generator (0 tokens for the deterministic local baseline).
5. **User Task Completion Rate:** Fraction of end-to-end review + confirm + verify workflows completed without manual intervention errors in HCI evaluations.
