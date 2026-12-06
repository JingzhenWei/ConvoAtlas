import { z } from "zod";

export const APP_VERSION = "0.2.0";

export const statuses = ["Inbox", "Active", "Blocked", "Waiting", "Review", "Completed", "Archived"] as const;
export const statusSchema = z.enum(statuses);
export type Status = z.infer<typeof statusSchema>;

export const relationTypes = ["related", "depends_on", "blocks", "part_of", "supersedes"] as const;
export const relationTypeSchema = z.enum(relationTypes);
export type RelationType = z.infer<typeof relationTypeSchema>;

export const categories = [
  "General",
  "Architecture",
  "Product",
  "Engineering",
  "Documentation",
  "Security",
  "Operations",
  "Research",
] as const;
export const categorySchema = z.enum(categories);
export type Category = z.infer<typeof categorySchema>;

export const tagSchema = z.string().trim().min(1).max(40).transform((val) => val.toLowerCase().replace(/^#+/u, "").replace(/\s+/gu, "-"));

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
  category: categorySchema.optional(),
  tags: z.array(tagSchema).max(10).optional(),
  suggestedDecisions: z.array(z.string().trim().min(1).max(1000)).max(10).optional(),
  suggestedActions: z.array(z.string().trim().min(1).max(300)).max(10).optional(),
});

export const updateSchema = z.object({
  id: z.string().uuid(),
  title: z.string().trim().min(1).max(100).optional(),
  summary: z.string().trim().min(1).max(500).optional(),
  category: categorySchema.optional(),
  tags: z.array(tagSchema).max(15).optional(),
  status: statusSchema.optional(),
  confirmCompletion: z.literal(true).optional(),
  decision: z.string().trim().min(1).max(1000).optional(),
  removeDecisionId: z.string().uuid().optional(),
  action: z.string().trim().min(1).max(300).optional(),
  completeAction: z.string().uuid().optional(),
  reopenAction: z.string().uuid().optional(),
  removeActionId: z.string().uuid().optional(),
  sourceMessageId: z.string().uuid().optional(),
  expectedVersion: z.number().int().min(1).optional(),
});

export type Candidate = z.infer<typeof candidateSchema>;
export type DuplicateMatch = { id: string; title: string; score: number; reason: string };
export type Proposal = Candidate & {
  category: Category;
  tags: string[];
  suggestedDecisions: string[];
  suggestedActions: string[];
  duplicates: DuplicateMatch[];
};
export type Draft = { id: string; transcript: Transcript; proposals: Proposal[]; createdAt?: string };
export type DraftSummary = { id: string; title: string; proposalCount: number; createdAt: string; draft: Draft };

export type Topic = {
  id: string;
  title: string;
  summary: string;
  status: Status;
  progress: number;
  category: Category;
  tags: string[];
  createdAt: string;
  updatedAt: string;
  version: number;
};

export type TopicRelation = { fromId: string; toId: string; relationType: RelationType; createdAt?: string };
export type View = { topics: Topic[]; relations: TopicRelation[] };

export type RelatedTopicSummary = {
  topicId: string;
  title: string;
  status: Status;
  category: Category;
  relationType: RelationType;
  direction: "outgoing" | "incoming";
};

export type Detail = {
  topic: Topic;
  evidence: { messageId: string; excerpt: string; conclusion: string | null; conversation: string; role: string }[];
  decisions: { id: string; text: string; sourceId: string | null; createdAt: string }[];
  actions: { id: string; text: string; done: boolean; sourceId: string | null; createdAt: string }[];
  events: { text: string; at: string }[];
  relations: RelatedTopicSummary[];
};

export type TopicContext = {
  detail: Detail;
  neighbors: Topic[];
};

export const backupSchema = z.object({
  version: z.number().int().min(1).max(2),
  exportedAt: z.string().optional(),
  conversations: z.array(z.object({
    id: z.string().uuid(),
    title: z.string().trim().min(1).max(200),
    sourceFormat: z.string().optional(),
    importedAt: z.string().optional(),
    messages: z.array(z.object({
      id: z.string().uuid(),
      conversationId: z.string().uuid().optional(),
      position: z.number().int().min(0),
      role: z.string().trim().min(1).max(80),
      content: z.string().trim().min(1).max(20_000),
      createdAt: z.string().optional(),
    })),
  })),
  relations: z.array(z.object({
    fromId: z.string().uuid(),
    toId: z.string().uuid(),
    relationType: relationTypeSchema.optional().default("related"),
    createdAt: z.string().optional(),
  })).default([]),
  topics: z.array(z.object({
    topic: z.object({
      id: z.string().uuid(),
      title: z.string().trim().min(1).max(100),
      summary: z.string().trim().min(1).max(500),
      status: statusSchema,
      category: categorySchema.optional().default("General"),
      tags: z.array(tagSchema).optional().default([]),
      createdAt: z.string().optional(),
      updatedAt: z.string().optional(),
      version: z.number().int().min(1).optional().default(1),
    }),
    evidence: z.array(z.object({
      messageId: z.string().uuid(),
      excerpt: z.string().min(1).max(1000),
      conclusion: z.string().nullable().optional(),
    })).default([]),
    decisions: z.array(z.object({
      id: z.string().uuid().optional(),
      text: z.string().trim().min(1).max(1000),
      sourceId: z.string().uuid().nullable().optional(),
      createdAt: z.string().optional(),
    })).default([]),
    actions: z.array(z.object({
      id: z.string().uuid().optional(),
      text: z.string().trim().min(1).max(300),
      done: z.boolean(),
      sourceId: z.string().uuid().nullable().optional(),
      createdAt: z.string().optional(),
    })).default([]),
    events: z.array(z.object({
      text: z.string().min(1),
      at: z.string(),
    })).default([]),
  })),
  occurrences: z.array(z.object({
    topicId: z.string().uuid(),
    messageId: z.string().uuid(),
  })).default([]),
});

export type BackupPayload = z.infer<typeof backupSchema>;

export const sample = {
  title: "Launch planning",
  messages: [
    { role: "user", content: "Topic: Documentation\nPrepare onboarding instructions for the first release.\n#docs #onboarding" },
    { role: "assistant", content: "Topic: Documentation\nInclude a short installation example." },
    { role: "user", content: "Topic: Release testing\nVerify the import and review workflow before shipping." },
    { role: "assistant", content: "Topic: Release testing\nUse a fresh database in the end-to-end test." },
  ],
};

export const extraSamples = {
  architecture: {
    title: "Knowledge Graph & MCP Architecture",
    messages: [
      { role: "user", content: "Topic: MCP Transport Security\nWe need rate limiting and OAuth token verification for remote ChatGPT connections.\nDecision: Enforce sliding-window rate limits on /mcp\n#security #oauth" },
      { role: "assistant", content: "Topic: MCP Transport Security\nKeep loopback mode isolated and verify issuer, audience, and atlas:access scope.\nAction: Add security headers and log redaction" },
      { role: "user", content: "Topic: Interactive Graph UX\nUsers should pan, zoom, and filter topics by lifecycle status.\nTODO: Add interactive SVG graph controls and status legend\n#graph #ui" },
      { role: "assistant", content: "Topic: Interactive Graph UX\nBind node inspection directly to message-level provenance so users can trace every conclusion." },
    ],
  },
  multilingual: {
    title: "ConvoAtlas 中文知识库规划",
    messages: [
      { role: "user", content: "主题: 对话主题提取\n需要支持中文和英文混合对话的自动主题提取与去重。\n决定: 采用中英文词法与二元组相似度匹配\n#nlp #i18n" },
      { role: "assistant", content: "主题: 对话主题提取\n待办: 为中文话题检索建立单元测试" },
      { role: "user", content: "主题: 数据备份与隐私\n确保多租户隔离，并支持一键导出与恢复 JSON 备份。\n#privacy #backup" },
    ],
  },
};

export function parseTranscript(input: string, format: "text" | "json"): Transcript {
  if (format === "json") {
    const parsed: unknown = JSON.parse(input);
    return transcriptSchema.parse(Array.isArray(parsed) ? { messages: parsed } : parsed);
  }
  const normalized = input.trim();
  const blocks = normalized.split(/\r?\n\s*\r?\n/u).filter((b) => b.trim().length > 0);
  const rawBlocks = blocks.length > 1
    ? blocks
    : normalized.split(/\r?\n(?=(?:user|assistant|system|tool|human)\s*[:：]\s*)/iu).filter((b) => b.trim().length > 0);

  const messages = rawBlocks.map((block) => {
    const match = /^(user|assistant|system|tool|human)\s*[:：]\s*/iu.exec(block);
    return {
      role: match?.[1]?.toLowerCase() ?? "source",
      content: block.slice(match?.[0].length ?? 0).trim(),
    };
  }).filter((m) => m.content.length > 0);

  return transcriptSchema.parse({ messages });
}

export function normalizedTitle(title: string) {
  return title.normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}

function tokenizeForSimilarity(text: string): Set<string> {
  const norm = normalizedTitle(text);
  const tokens = new Set<string>();
  if (!norm) return tokens;
  for (const part of norm.split(/\s+/u)) {
    if (!part) continue;
    tokens.add(part);
    // Add character bigrams for CJK runs so Chinese/Japanese/Korean titles match without spaces
    if (/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u.test(part) && part.length >= 2) {
      const chars = [...part];
      for (let i = 0; i < chars.length - 1; i++) {
        tokens.add(chars[i] + chars[i + 1]);
      }
    }
  }
  return tokens;
}

export function computeTitleSimilarity(a: string, b: string): { score: number; reason: string } | null {
  const normA = normalizedTitle(a);
  const normB = normalizedTitle(b);
  if (!normA || !normB) {
    return a.trim() === b.trim() ? { score: 1, reason: "Exact match" } : null;
  }
  if (normA === normB) return { score: 1, reason: "Exact title match" };
  if ((normA.length >= 4 && normB.includes(normA)) || (normB.length >= 4 && normA.includes(normB))) {
    const ratio = Math.min(normA.length, normB.length) / Math.max(normA.length, normB.length);
    if (ratio >= 0.45) {
      return { score: Number(Math.max(0.75, ratio).toFixed(2)), reason: "Title containment match" };
    }
  }
  const left = tokenizeForSimilarity(a);
  const right = tokenizeForSimilarity(b);
  if (!left.size || !right.size) return null;
  const overlap = [...left].filter((token) => right.has(token)).length;
  const union = new Set([...left, ...right]).size;
  const jaccard = overlap / union;
  if (overlap >= 2 && jaccard >= 0.5) {
    return { score: Number(jaccard.toFixed(2)), reason: `Keyword overlap (${Math.round(jaccard * 100)}%)` };
  }
  return null;
}

const categoryRules: { category: Category; pattern: RegExp }[] = [
  { category: "Security", pattern: /\b(auth|oauth|jwt|token|security|privacy|xss|injection|rate.?limit|csrf|rbac|encrypt)\b|安全|隐私|鉴权|权限|加密/iu },
  { category: "Documentation", pattern: /\b(doc|docs|documentation|readme|guide|onboarding|tutorial|manual|changelog)\b|文档|指南|说明|教程/iu },
  { category: "Architecture", pattern: /\b(architect|schema|database|sqlite|drizzle|mcp|transport|protocol|graph|system design|api)\b|架构|数据库|协议|图谱/iu },
  { category: "Operations", pattern: /\b(docker|ci|cd|deploy|container|healthz|backup|restore|release|shipping|monitor|tunnel)\b|部署|容器|备份|发布|运维/iu },
  { category: "Research", pattern: /\b(experiment|benchmark|baseline|precision|recall|f1|evaluation|rag|segmentation|study|paper)\b|研究|实验|指标|评测/iu },
  { category: "Engineering", pattern: /\b(test|testing|vitest|playwright|e2e|lint|build|typescript|react|vite|bug|fix|ui|ux)\b|测试|开发|前端|修复/iu },
  { category: "Product", pattern: /\b(roadmap|prd|user|workflow|feature|milestone|priority|launch|growth|onboarding)\b|产品|需求|规划|里程碑|功能/iu },
];

export function inferCategory(text: string): Category {
  for (const rule of categoryRules) {
    if (rule.pattern.test(text)) return rule.category;
  }
  return "General";
}

export function extractTags(text: string): string[] {
  const tags = new Set<string>();
  const hashMatches = text.matchAll(/(?:^|\s)#([\p{L}\p{N}_-]{2,30})/gu);
  for (const match of hashMatches) {
    tags.add(match[1].toLowerCase());
  }
  const keywordMap: [RegExp, string][] = [
    [/\bmcp\b/iu, "mcp"],
    [/\boauth|jwt\b/iu, "oauth"],
    [/\bsqlite|fts5|drizzle\b/iu, "sqlite"],
    [/\bdocker|container\b/iu, "docker"],
    [/\bgraph|图谱\b/iu, "knowledge-graph"],
    [/\btest|playwright|vitest|测试\b/iu, "testing"],
    [/\bsecurity|privacy|安全|隐私\b/iu, "security"],
    [/\bbackup|restore|备份\b/iu, "backup"],
    [/\bdoc|readme|文档\b/iu, "docs"],
  ];
  for (const [pattern, tag] of keywordMap) {
    if (pattern.test(text)) tags.add(tag);
  }
  return [...tags].slice(0, 6);
}

function extractCues(messages: Transcript["messages"], indexes: number[]) {
  const decisions: string[] = [];
  const actions: string[] = [];
  for (const idx of indexes) {
    const content = messages[idx]?.content ?? "";
    for (const rawLine of content.split(/\r?\n/u)) {
      const line = rawLine.trim();
      const decMatch = /^(?:decision|decided|agreed|决定|确定)\s*[:：]\s*(.+)$/iu.exec(line);
      if (decMatch?.[1]) decisions.push(decMatch[1].trim().slice(0, 1000));
      const actMatch = /^(?:(?:todo|action|next|milestone|待办|下一步)\s*[:：]|-\s*\[\s*\])\s*(.+)$/iu.exec(line);
      if (actMatch?.[1]) actions.push(actMatch[1].trim().slice(0, 300));
    }
  }
  return {
    suggestedDecisions: [...new Set(decisions)].slice(0, 5),
    suggestedActions: [...new Set(actions)].slice(0, 5),
  };
}

export function extract(transcript: Transcript, candidates?: Candidate[]): (Candidate & {
  category: Category;
  tags: string[];
  suggestedDecisions: string[];
  suggestedActions: string[];
})[] {
  const groups = new Map<string, Candidate & {
    category: Category;
    tags: string[];
    suggestedDecisions: string[];
    suggestedActions: string[];
  }>();

  const entries: Candidate[] = candidates ?? transcript.messages.map(({ content }, index) => {
    const heading = /^(?:#{1,6}\s+|\[?(?:topic|主题)\]?\s*[:：\]]\s*)([^\r\n]+)/iu.exec(content)?.[1];
    const cleanBody = content.replace(/^(?:#{1,6}\s+|\[?(?:topic|主题)\]?\s*[:：\]]\s*)[^\r\n]+\r?\n?/iu, "").trim();
    const sentence = (cleanBody || content).split(/\r?\n|(?<=[.!?。！？])\s*/u)[0];
    return {
      title: (heading ?? sentence).trim().slice(0, 100),
      messageIndexes: [index],
      conclusion: undefined,
    };
  });

  for (const candidate of entries) {
    if (candidate.messageIndexes.some((index) => index < 0 || index >= transcript.messages.length)) {
      throw new Error("Each topic must cite a message from this transcript.");
    }
    const uniqueIndexes = [...new Set(candidate.messageIndexes)];
    const combinedText = [
      candidate.title,
      candidate.conclusion ?? "",
      ...uniqueIndexes.map((idx) => transcript.messages[idx].content),
    ].join("\n");
    const cues = extractCues(transcript.messages, uniqueIndexes);
    const category = candidate.category ?? inferCategory(combinedText);
    const tags = candidate.tags?.length ? candidate.tags : extractTags(combinedText);
    const suggestedDecisions = candidate.suggestedDecisions?.length ? candidate.suggestedDecisions : cues.suggestedDecisions;
    const suggestedActions = candidate.suggestedActions?.length ? candidate.suggestedActions : cues.suggestedActions;

    const key = normalizedTitle(candidate.title) || candidate.title;
    const existing = groups.get(key);
    if (existing) {
      existing.messageIndexes = [...new Set([...existing.messageIndexes, ...uniqueIndexes])];
      existing.tags = [...new Set([...existing.tags, ...tags])].slice(0, 8);
      existing.suggestedDecisions = [...new Set([...existing.suggestedDecisions, ...suggestedDecisions])].slice(0, 8);
      existing.suggestedActions = [...new Set([...existing.suggestedActions, ...suggestedActions])].slice(0, 8);
    } else {
      groups.set(key, {
        ...candidate,
        messageIndexes: uniqueIndexes,
        category,
        tags,
        suggestedDecisions,
        suggestedActions,
      });
    }
  }
  return [...groups.values()].slice(0, 20);
}
