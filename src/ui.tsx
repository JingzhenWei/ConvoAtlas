import { useApp } from "@modelcontextprotocol/ext-apps/react";
import { useEffect, useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  APP_VERSION,
  categories,
  statuses,
  type Category,
  type Detail,
  type Draft,
  type DraftSummary,
  type RelationType,
  type Status,
  type View,
} from "./domain.js";
import { BrandLogo, ExpandIcon, GraphIcon, SearchIcon, SunMoonIcon } from "./components/Icons.js";
import { ImportPanel, ReviewDraftPanel } from "./components/ImportReview.js";
import { KnowledgeGraph } from "./components/KnowledgeGraph.js";
import { TopicDetail } from "./components/TopicDetail.js";
import "./ui.css";

type Payload = {
  view?: View;
  draft?: Draft;
  drafts?: DraftSummary[];
  detail?: Detail;
  backup?: unknown;
  importedTopics?: number;
  importedConversations?: number;
  capabilities?: { deepSeek: boolean };
};

type ToolResult = {
  isError?: boolean;
  structuredContent?: unknown;
  _meta?: Record<string, unknown>;
  content?: { type: string; text?: string }[];
};

type Tab = "workspace" | "graph" | "review" | "settings";

class ConnectionProblem extends Error {}

function connectionProblem(reason: unknown): ConnectionProblem {
  const message = reason instanceof Error ? reason.message : "";
  // The host may wrap the HTTP error and not forward response headers.
  const busy = /\b(?:429|too many requests|rate limit(?:ed| exceeded)?)\b/iu.test(message);
  return new ConnectionProblem(busy
    ? "ConvoAtlas is temporarily busy. Wait a moment before refreshing."
    : "ConvoAtlas couldn't connect. Refresh the workspace or reopen it in ChatGPT.");
}

function unpack(result: ToolResult): Payload {
  if (result.isError) {
    throw new Error(result.content?.find((item) => item.type === "text")?.text ?? "The operation failed.");
  }
  const payload = (result.structuredContent ?? {}) as Payload;
  return { ...payload, backup: result._meta?.backup };
}

function Atlas() {
  const [view, setView] = useState<View>({ topics: [], relations: [] });
  const [hasLoadedView, setHasLoadedView] = useState(false);
  const [connectionIssue, setConnectionIssue] = useState("");
  const [draft, setDraft] = useState<Draft>();
  const [drafts, setDrafts] = useState<DraftSummary[]>([]);
  const [deepSeekAvailable, setDeepSeekAvailable] = useState(false);
  const [detail, setDetail] = useState<Detail>();
  const [tab, setTab] = useState<Tab>("workspace");
  const [panel, setPanel] = useState<"topics" | "graph">("topics");
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<Status | "">("");
  const [categoryFilter, setCategoryFilter] = useState<Category | "">("");
  const [display, setDisplay] = useState("inline");
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const [backup, setBackup] = useState("");
  const [restoreInput, setRestoreInput] = useState("");
  const [restoreMode, setRestoreMode] = useState<"merge" | "replace">("merge");
  const [pending, setPending] = useState(false);
  const [notice, setNotice] = useState("");
  const [problem, setProblem] = useState("");
  const [confirmation, setConfirmation] = useState<"complete" | "delete-topic" | "delete-all" | "merge" | "restore-replace">();
  const [mergeTarget, setMergeTarget] = useState("");
  const [allTopics, setAllTopics] = useState<View["topics"]>([]);

  function applyTheme(next: "light" | "dark") {
    setTheme(next);
    document.documentElement.dataset.theme = next;
  }

  function receive(payload: Payload) {
    if (payload.view) {
      setView(payload.view);
      setHasLoadedView(true);
    }
    if (payload.detail) setDetail(payload.detail);
    if (payload.drafts) setDrafts(payload.drafts);
    if (payload.draft) setDraft(payload.draft);
    if (payload.capabilities) setDeepSeekAvailable(payload.capabilities.deepSeek);
    if (payload.backup) setBackup(JSON.stringify(payload.backup, null, 2));
  }

  const { app, error } = useApp({
    appInfo: { name: "ConvoAtlas", version: APP_VERSION },
    capabilities: {},
    onAppCreated(bridge) {
      bridge.ontoolresult = async (result) => {
        try {
          receive(unpack(result as ToolResult));
          setConnectionIssue("");
          setProblem("");
        } catch (reason) {
          setProblem((reason as Error).message);
        }
      };
      bridge.onhostcontextchanged = (context) => {
        if (context.displayMode) setDisplay(context.displayMode);
        if (context.theme === "dark" || context.theme === "light") applyTheme(context.theme);
      };
      bridge.ontoolcancelled = () => setProblem("The host cancelled the tool call.");
    },
  });

  useEffect(() => {
    const context = app?.getHostContext();
    if (context?.displayMode) setDisplay(context.displayMode);
    if (context?.theme === "dark" || context?.theme === "light") applyTheme(context.theme);
  }, [app]);

  async function call(name: string, args: Record<string, unknown> = {}): Promise<Payload> {
    if (!app) throw connectionProblem(undefined);
    let result: ToolResult;
    try {
      result = (await app.callServerTool({ name, arguments: args })) as ToolResult;
    } catch (reason) {
      throw connectionProblem(reason);
    }
    setConnectionIssue("");
    return unpack(result);
  }

  async function run(work: () => Promise<void>, message = "") {
    setPending(true);
    setProblem("");
    setNotice("");
    try {
      await work();
      setNotice(message);
    } catch (reason) {
      if (reason instanceof ConnectionProblem) setConnectionIssue(reason.message);
      else setProblem(reason instanceof Error ? reason.message : "The operation failed.");
    } finally {
      setPending(false);
    }
  }

  function refreshWorkspace() {
    void run(async () => {
      const payload = await call("open_atlas");
      if (!payload.view) throw connectionProblem(undefined);
      receive(payload);
      setQuery("");
      setStatusFilter("");
      setCategoryFilter("");
      setDetail(undefined);
      setConfirmation(undefined);
    });
  }

  function selectTopic(id: string) {
    void run(async () => {
      setConfirmation(undefined);
      receive(await call("read_topic", { id }));
    });
  }

  async function updateTopic(args: Record<string, unknown>, message?: string) {
    if (!detail) return;
    await run(async () => {
      receive(await call("update_topic", { id: detail.topic.id, ...args }));
      receive(
        await call("search_topics", {
          query,
          ...(statusFilter ? { status: statusFilter } : {}),
          ...(categoryFilter ? { category: categoryFilter } : {}),
        }),
      );
      setConfirmation(undefined);
    }, message);
  }

  function searchTopics(nextQuery = query, nextStatus = statusFilter, nextCategory = categoryFilter) {
    if (pending) return;
    void run(async () =>
      receive(
        await call("search_topics", {
          query: nextQuery,
          ...(nextStatus ? { status: nextStatus } : {}),
          ...(nextCategory ? { category: nextCategory } : {}),
        }),
      ),
    );
  }

  async function handleLink(fromId: string, toId: string, relationType: RelationType) {
    await run(async () => {
      receive(await call("link_topics", { fromId, toId, relationType }));
    }, "Topics linked.");
  }

  async function handleUnlink(fromId: string, toId: string) {
    await run(async () => {
      receive(await call("unlink_topics", { fromId, toId }));
    }, "Relation removed.");
  }

  const stats = useMemo(() => {
    const active = view.topics.filter((t) => t.status === "Active" || t.status === "Review").length;
    const completed = view.topics.filter((t) => t.status === "Completed").length;
    const avgProgress = view.topics.length
      ? Math.round(view.topics.reduce((acc, t) => acc + t.progress, 0) / view.topics.length)
      : 0;
    return { total: view.topics.length, active, completed, relations: view.relations.length, avgProgress };
  }, [view]);

  const activeDraft = draft ?? drafts[0]?.draft;
  const connectionMessage = connectionIssue || (error ? connectionProblem(error).message : "");

  return (
    <main className="atlas">
      <header className="masthead">
        <div className="brand-wrap">
          <BrandLogo className="brand-icon" />
          <div>
            <h1>ConvoAtlas</h1>
            <p>Turn AI conversations into a living knowledge map</p>
          </div>
        </div>
        <div className="row">
          <button
            type="button"
            className="secondary sm"
            aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} theme`}
            onClick={() => applyTheme(theme === "dark" ? "light" : "dark")}
          >
            <SunMoonIcon dark={theme === "dark"} className="icon-sm" />
            {theme === "dark" ? "Light" : "Dark"}
          </button>
          <button
            type="button"
            className="secondary sm"
            disabled={!app || pending}
            onClick={() =>
              void run(async () => {
                const result = await app?.requestDisplayMode({ mode: display === "fullscreen" ? "inline" : "fullscreen" });
                if (!result) return;
                setDisplay(result.mode);
                if (result.mode === display) setNotice("The current host kept the existing display mode.");
              })
            }
          >
            <ExpandIcon expanded={display === "fullscreen"} className="icon-sm" />
            {display === "fullscreen" ? "Exit fullscreen" : "Fullscreen"}
          </button>
        </div>
      </header>

      <nav className="nav-tabs" aria-label="Workspace sections">
        <button
          type="button"
          className="nav-tab"
          aria-current={tab === "workspace" ? "page" : undefined}
          onClick={() => setTab("workspace")}
        >
          Workspace
        </button>
        <button
          type="button"
          className="nav-tab"
          aria-current={tab === "graph" ? "page" : undefined}
          onClick={() => setTab("graph")}
        >
          <GraphIcon className="icon-sm" /> Knowledge Graph
        </button>
        <button
          type="button"
          className="nav-tab"
          aria-current={tab === "review" ? "page" : undefined}
          onClick={() => setTab("review")}
        >
          Review Queue {drafts.length > 0 && <span className="pill">{drafts.length}</span>}
        </button>
        <button
          type="button"
          className="nav-tab"
          aria-current={tab === "settings" ? "page" : undefined}
          onClick={() => setTab("settings")}
        >
          Data & Settings
        </button>
      </nav>

      {!hasLoadedView && !connectionMessage && !problem && <p role="status">Loading the workspace…</p>}
      {connectionMessage && (
        <div className="row" aria-label="Connection status">
          <p role="status">{connectionMessage}{hasLoadedView ? " Showing the last loaded data." : ""}</p>
          {app && (
            <button type="button" className="secondary sm" disabled={pending} onClick={refreshWorkspace}>
              Refresh workspace
            </button>
          )}
        </div>
      )}
      {problem && (
        <p className="feedback error" role="alert">{problem}</p>
      )}
      {notice && (
        <p className="feedback" role="status">
          {notice}
        </p>
      )}

      {hasLoadedView && tab === "workspace" && (
        <>
          <section className="stats-grid" aria-label="Workspace summary">
            <div className="stat-card">
              <span className="stat-value">{stats.total}</span>
              <span className="stat-label">Confirmed Topics</span>
            </div>
            <div className="stat-card">
              <span className="stat-value">{stats.active}</span>
              <span className="stat-label">Active / Review</span>
            </div>
            <div className="stat-card">
              <span className="stat-value">{stats.relations}</span>
              <span className="stat-label">Topic Links</span>
            </div>
            <div className="stat-card">
              <span className="stat-value">{stats.avgProgress}%</span>
              <span className="stat-label">Avg Milestones</span>
            </div>
          </section>

          {view.topics.length === 0 && !activeDraft && (
            <section className="onboarding-banner" aria-label="Quick start guide">
              <h2>Start your knowledge map in 30 seconds</h2>
              <p className="muted-sm">
                1. Click <strong>Try sample</strong> or paste a chat transcript below. 2. Review AI/local topic proposals and potential duplicates. 3. Confirm to link topics, track milestones, and explore your graph.
              </p>
            </section>
          )}

          <ImportPanel
            appReady={Boolean(app)}
            deepSeekAvailable={deepSeekAvailable}
            pending={pending}
            onPrepare={async (args) => {
              await run(async () => {
                receive(await call(args.confirmDeepSeek ? "preview_import_with_deepseek" : "prepare_import", args));
              });
            }}
          />

          {activeDraft && (
            <ReviewDraftPanel
              draft={activeDraft}
              pending={pending}
              onConfirm={async (choices) => {
                await run(async () => {
                  receive(await call("confirm_import", { draftId: activeDraft.id, choices, confirmed: true }));
                  setDraft(undefined);
                  setQuery("");
                }, "Selected topics saved.");
              }}
              onDismiss={async (draftId) => {
                await run(async () => {
                  receive(await call("dismiss_import", { draftId }));
                  setDraft(undefined);
                }, "Draft dismissed.");
              }}
            />
          )}

          <section className="surface" aria-labelledby="topics-title">
            <div className="section-head">
              <h2 id="topics-title">Topics</h2>
              <div className="row" aria-label="Topic layout">
                <button type="button" className="secondary sm" aria-pressed={panel === "topics"} onClick={() => setPanel("topics")}>
                  Cards
                </button>
                <button type="button" className="secondary sm" aria-pressed={panel === "graph"} onClick={() => setPanel("graph")}>
                  Graph
                </button>
              </div>
            </div>

            <div className="row" role="search">
              <SearchIcon className="icon-sm" />
              <input
                value={query}
                placeholder="Search topics, tags, or summaries…"
                aria-label="Search topics"
                onChange={(event) => setQuery(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && !event.nativeEvent.isComposing && app) searchTopics();
                }}
              />
              <select
                aria-label="Filter by status"
                value={statusFilter}
                onChange={(e) => {
                  const next = e.target.value as Status | "";
                  setStatusFilter(next);
                  if (app) searchTopics(query, next, categoryFilter);
                }}
              >
                <option value="">All statuses</option>
                {statuses.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
              <select
                aria-label="Filter by category"
                value={categoryFilter}
                onChange={(e) => {
                  const next = e.target.value as Category | "";
                  setCategoryFilter(next);
                  if (app) searchTopics(query, statusFilter, next);
                }}
              >
                <option value="">All categories</option>
                {categories.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              <button type="button" className="secondary" disabled={!app || pending} onClick={() => searchTopics()}>
                Search
              </button>
            </div>

            {!view.topics.length && !connectionMessage && (
              <p className="empty">{query || statusFilter || categoryFilter ? "No matching topics." : "Reviewed topics will appear here."}</p>
            )}

            {panel === "graph" && view.topics.length > 0 && (
              <KnowledgeGraph
                view={view}
                selectedId={detail?.topic.id}
                pending={pending}
                onSelect={selectTopic}
                onLink={handleLink}
                onUnlink={handleUnlink}
              />
            )}

            {panel === "topics" && (
              <div className="cards">
                {view.topics.map((topic) => (
                  <button type="button" className="card" key={topic.id} disabled={pending} onClick={() => selectTopic(topic.id)}>
                    <div className="row">
                      <span className={`status status-${topic.status.toLowerCase()}`}>{topic.status}</span>
                      <span className="pill">{topic.category}</span>
                    </div>
                    <strong>{topic.title}</strong>
                    <span className="card-summary">{topic.summary}</span>
                    {topic.tags.length > 0 && (
                      <div className="row">
                        {topic.tags.slice(0, 3).map((tag) => (
                          <span key={tag} className="tag-chip">
                            #{tag}
                          </span>
                        ))}
                      </div>
                    )}
                    <span className="progress">{topic.progress}% milestones</span>
                  </button>
                ))}
              </div>
            )}
          </section>
        </>
      )}

      {hasLoadedView && tab === "graph" && (
        <section className="surface" aria-label="Full knowledge graph">
          <div className="section-head">
            <h2>Knowledge Graph</h2>
            <span className="muted-sm">Drag nodes to organize · Drag background to pan · Click a node to inspect provenance</span>
          </div>
          {view.topics.length > 0 ? (
            <KnowledgeGraph
              view={view}
              selectedId={detail?.topic.id}
              pending={pending}
              onSelect={selectTopic}
              onLink={handleLink}
              onUnlink={handleUnlink}
            />
          ) : (
            <p className="empty">Confirm at least one topic in Workspace to visualize the knowledge graph.</p>
          )}
        </section>
      )}

      {hasLoadedView && tab === "review" && (
        <section className="surface" aria-label="Review queue">
          <div className="section-head">
            <h2>Review Queue ({drafts.length})</h2>
            <button
              type="button"
              className="secondary sm"
              disabled={!app || pending}
              onClick={() => void run(async () => receive(await call("list_drafts")))}
            >
              Refresh queue
            </button>
          </div>
          {drafts.length === 0 ? (
            <p className="empty">No pending drafts. Import a conversation in Workspace to review topic candidates.</p>
          ) : (
            drafts.map((item) => (
              <ReviewDraftPanel
                key={item.id}
                draft={item.draft}
                pending={pending}
                onConfirm={async (choices) => {
                  await run(async () => {
                    receive(await call("confirm_import", { draftId: item.id, choices, confirmed: true }));
                    if (draft?.id === item.id) setDraft(undefined);
                  }, "Selected topics saved.");
                }}
                onDismiss={async (draftId) => {
                  await run(async () => {
                    receive(await call("dismiss_import", { draftId }));
                    if (draft?.id === draftId) setDraft(undefined);
                  }, "Draft dismissed.");
                }}
              />
            ))
          )}
        </section>
      )}

      {detail && (tab === "workspace" || tab === "graph") && (
        <TopicDetail
          detail={detail}
          allTopics={view.topics}
          pending={pending}
          onClose={() => {
            setDetail(undefined);
            setConfirmation(undefined);
          }}
          onSelectTopic={selectTopic}
          onUpdate={updateTopic}
          onRequestComplete={() => setConfirmation("complete")}
          onRequestMerge={() =>
            void run(async () => {
              setAllTopics((await call("search_topics")).view?.topics ?? []);
              setMergeTarget("");
              setConfirmation("merge");
            })
          }
          onRequestDelete={() => setConfirmation("delete-topic")}
          onLink={handleLink}
          onUnlink={handleUnlink}
        />
      )}

      {hasLoadedView && (tab === "workspace" || tab === "settings") && (
        <section className="surface data" aria-label="Workspace data">
          <div className="section-head" style={{ width: "100%" }}>
            <h2>Backup, Restore & Workspace Data</h2>
            <span className="mono-badge">Schema v2 · {APP_VERSION}</span>
          </div>
          <div className="row">
            <button
              type="button"
              className="secondary"
              disabled={!app || pending}
              onClick={() => void run(async () => receive(await call("export_atlas")), "Backup is ready.")}
            >
              Export backup
            </button>
            <button type="button" className="danger" disabled={!app || pending} onClick={() => setConfirmation("delete-all")}>
              Delete workspace data
            </button>
          </div>

          {backup && (
            <div className="backup">
              <label>
                Backup JSON
                <textarea aria-label="Backup JSON" className="mono-textarea" rows={6} readOnly value={backup} />
              </label>
              <button
                type="button"
                className="secondary"
                disabled={pending}
                onClick={() =>
                  void run(async () => {
                    if (!app?.getHostCapabilities()?.downloadFile) {
                      throw new Error("This host does not offer file downloads. Copy the JSON above to save it.");
                    }
                    const response = await app.downloadFile({
                      contents: [
                        {
                          type: "resource",
                          resource: { uri: "file:///convoatlas-backup.json", mimeType: "application/json", text: backup },
                        },
                      ],
                    });
                    if (response.isError) throw new Error("The host did not save the file. Copy the JSON above to save it.");
                  })
                }
              >
                Download JSON
              </button>
            </div>
          )}

          {tab === "settings" && (
            <div className="backup">
              <h3>Restore from JSON Backup</h3>
              <textarea
                aria-label="Restore backup JSON"
                className="mono-textarea"
                rows={4}
                placeholder="Paste exported ConvoAtlas JSON backup here…"
                value={restoreInput}
                onChange={(e) => setRestoreInput(e.target.value)}
              />
              <div className="row">
                <select aria-label="Restore mode" value={restoreMode} onChange={(e) => setRestoreMode(e.target.value as "merge" | "replace")}>
                  <option value="merge">Merge into existing workspace</option>
                  <option value="replace">Replace entire workspace</option>
                </select>
                <button
                  type="button"
                  disabled={!app || pending || !restoreInput.trim()}
                  onClick={() => {
                    if (restoreMode === "replace") {
                      setConfirmation("restore-replace");
                      return;
                    }
                    void run(async () => {
                      const parsed = JSON.parse(restoreInput) as Record<string, unknown>;
                      const res = await call("restore_atlas", { backup: parsed, mode: "merge", confirmed: true });
                      receive(res);
                      setRestoreInput("");
                    }, "Backup merged into workspace.");
                  }}
                >
                  Restore backup
                </button>
              </div>
            </div>
          )}
        </section>
      )}

      {confirmation && (
        <section className="confirm" role="alertdialog" aria-modal="false" aria-labelledby="confirm-title">
          <h2 id="confirm-title">
            {
              {
                complete: "Complete topic?",
                merge: "Merge these topics?",
                "delete-topic": "Delete this topic?",
                "delete-all": "Delete all workspace data?",
                "restore-replace": "Replace all workspace data with backup?",
              }[confirmation]
            }
          </h2>
          {confirmation === "merge" && (
            <label>
              Destination{" "}
              <select value={mergeTarget} onChange={(event) => setMergeTarget(event.target.value)}>
                <option value="">Select a topic</option>
                {allTopics
                  .filter(({ id }) => id !== detail?.topic.id)
                  .map(({ id, title }) => (
                    <option value={id} key={id}>
                      {title}
                    </option>
                  ))}
              </select>
            </label>
          )}
          <div className="row">
            <button
              type="button"
              className={confirmation === "complete" ? "" : "danger"}
              disabled={pending || (confirmation === "merge" && !mergeTarget)}
              onClick={() =>
                void run(async () => {
                  if (confirmation === "complete") {
                    await updateTopic({ status: "Completed", confirmCompletion: true });
                  } else if (confirmation === "merge") {
                    receive(await call("merge_topics", { fromId: detail?.topic.id, toId: mergeTarget, confirmed: true }));
                    setQuery("");
                  } else if (confirmation === "restore-replace") {
                    const parsed = JSON.parse(restoreInput) as Record<string, unknown>;
                    receive(await call("restore_atlas", { backup: parsed, mode: "replace", confirmed: true }));
                    setRestoreInput("");
                    setDetail(undefined);
                  } else {
                    receive(
                      await call("delete_atlas_data", {
                        scope: confirmation === "delete-all" ? "workspace" : "topic",
                        ...(confirmation === "delete-topic" ? { id: detail?.topic.id } : {}),
                        confirmed: true,
                      }),
                    );
                    setDetail(undefined);
                    setBackup("");
                    setDraft(undefined);
                    setQuery("");
                  }
                  setConfirmation(undefined);
                }, "Change saved.")
              }
            >
              Confirm
            </button>
            <button type="button" className="secondary" onClick={() => setConfirmation(undefined)}>
              Cancel
            </button>
          </div>
        </section>
      )}
    </main>
  );
}

createRoot(document.getElementById("root")!).render(<Atlas />);
