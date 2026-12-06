import { z } from "zod";

export const statuses = ["Inbox", "Active", "Blocked", "Waiting", "Review", "Completed", "Archived"] as const;
export const statusSchema = z.enum(statuses);
export type Status = z.infer<typeof statusSchema>;

export const messageSchema = z.object({
  role: z.string().trim().min(1).max(80),
  content: z.string().trim().min(1).max(20_000),
});
export const transcriptSchema = z.object({
  title: z.string().trim().min(1).max(200).default("Untitled conversation"),
  messages: z.array(messageSchema).min(1).max(300),
});
export type Transcript = z.infer<typeof transcriptSchema>;
export const candidateSchema = z.object({
  title: z.string().trim().min(1).max(100),
  messageIndexes: z.array(z.number().int().min(0)).min(1).max(300),
  conclusion: z.string().trim().min(1).max(500).optional(),
});
export const updateSchema = z.object({
  id: z.string().uuid(),
  status: statusSchema.optional(),
  confirmCompletion: z.literal(true).optional(),
  decision: z.string().trim().min(1).max(1000).optional(),
  action: z.string().trim().min(1).max(300).optional(),
  completeAction: z.string().uuid().optional(),
  sourceMessageId: z.string().uuid().optional(),
});

export type Candidate = z.infer<typeof candidateSchema>;
export type Proposal = Candidate & { duplicates: { id: string; title: string }[] };
export type Draft = { id: string; transcript: Transcript; proposals: Proposal[] };
export type Topic = { id: string; title: string; summary: string; status: Status; progress: number };
export type View = { topics: Topic[]; relations: { fromId: string; toId: string }[] };
export type Detail = { topic: Topic; evidence: { messageId: string; excerpt: string; conclusion: string | null; conversation: string; role: string }[]; decisions: { text: string; sourceId: string | null }[]; actions: { id: string; text: string; done: boolean; sourceId: string | null }[]; events: { text: string; at: string }[] };

export const sample = {
  title: "Launch planning",
  messages: [
    { role: "user", content: "Topic: Documentation\nPrepare onboarding instructions for the first release." },
    { role: "assistant", content: "Topic: Documentation\nInclude a short installation example." },
    { role: "user", content: "Topic: Release testing\nVerify the import and review workflow before shipping." },
    { role: "assistant", content: "Topic: Release testing\nUse a fresh database in the end-to-end test." },
  ],
};

export function parseTranscript(input: string, format: "text" | "json"): Transcript {
  if (format === "json") {
    const parsed: unknown = JSON.parse(input);
    return transcriptSchema.parse(Array.isArray(parsed) ? { messages: parsed } : parsed);
  }
  const messages = input.trim().split(/\r?\n\s*\r?\n/u).map((block) => {
    const match = /^(user|assistant|system|tool|human)\s*:\s*/iu.exec(block);
    return { role: match?.[1]?.toLowerCase() ?? "source", content: block.slice(match?.[0].length ?? 0) };
  });
  return transcriptSchema.parse({ messages });
}

export function normalizedTitle(title: string) {
  return title.normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}

export function extract(transcript: Transcript, candidates?: Candidate[]): Candidate[] {
  const groups = new Map<string, Candidate>();
  const entries = candidates ?? transcript.messages.map(({ content }, index) => {
    const heading = /^(?:#{1,6}\s+|(?:topic|主题)\s*[:：]\s*)([^\r\n]+)/iu.exec(content)?.[1];
    const sentence = content.split(/\r?\n|(?<=[.!?。！？])\s*/u)[0];
    return { title: (heading ?? sentence).trim().slice(0, 100), messageIndexes: [index], conclusion: undefined };
  });
  for (const candidate of entries) {
    if (candidate.messageIndexes.some((index) => index >= transcript.messages.length)) {
      throw new Error("Each topic must cite a message from this transcript.");
    }
    const key = normalizedTitle(candidate.title) || candidate.title;
    const existing = groups.get(key);
    if (existing) {
      existing.messageIndexes = [...new Set([...existing.messageIndexes, ...candidate.messageIndexes])];
    } else {
      groups.set(key, { ...candidate, messageIndexes: [...new Set(candidate.messageIndexes)] });
    }
  }
  return [...groups.values()].slice(0, 20);
}
