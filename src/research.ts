import type { Candidate, Transcript } from "./domain.js";

/**
 * Extension interfaces for reproducible research experiments on
 * conversation segmentation, knowledge extraction, retrieval, and graph construction.
 */
export interface TopicSegmenter {
  readonly name: string;
  segment(transcript: Transcript): Promise<Candidate[]> | Candidate[];
}

export interface RetrievalBenchmarkCase {
  id: string;
  query: string;
  expectedTopicTitles: string[];
  k: number;
}

export interface SegmentationBenchmarkCase {
  id: string;
  transcript: Transcript;
  goldTitles: string[];
}

export interface EvaluationMetrics {
  precision: number;
  recall: number;
  f1: number;
  recallAtK?: number;
  latencyMs: number;
  tokenCost?: number;
  taskCompletionRate?: number;
}

export function computeSetPRF1(predicted: string[], gold: string[]): { precision: number; recall: number; f1: number } {
  const predSet = new Set(predicted.map((s) => s.trim().toLowerCase()).filter(Boolean));
  const goldSet = new Set(gold.map((s) => s.trim().toLowerCase()).filter(Boolean));
  if (predSet.size === 0 && goldSet.size === 0) return { precision: 1, recall: 1, f1: 1 };
  if (predSet.size === 0 || goldSet.size === 0) return { precision: 0, recall: 0, f1: 0 };

  let tp = 0;
  for (const item of predSet) {
    if (goldSet.has(item)) tp++;
  }
  const precision = tp / predSet.size;
  const recall = tp / goldSet.size;
  const f1 = precision + recall === 0 ? 0 : (2 * precision * recall) / (precision + recall);
  return {
    precision: Number(precision.toFixed(4)),
    recall: Number(recall.toFixed(4)),
    f1: Number(f1.toFixed(4)),
  };
}

export function computeRecallAtK(rankedTitles: string[], relevantTitles: string[], k: number): number {
  const gold = new Set(relevantTitles.map((s) => s.trim().toLowerCase()).filter(Boolean));
  if (gold.size === 0) return 1;
  const topK = rankedTitles.slice(0, Math.max(0, k)).map((s) => s.trim().toLowerCase());
  const hits = topK.filter((t) => gold.has(t)).length;
  return Number((hits / gold.size).toFixed(4));
}
