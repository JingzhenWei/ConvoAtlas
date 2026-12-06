import { useApp } from "@modelcontextprotocol/ext-apps/react";
import { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { statuses, type Detail, type Draft, type Status, type View } from "./domain.js";
import "./ui.css";

type Payload = { view?: View; draft?: Draft; detail?: Detail; backup?: unknown };
type ToolResult = { isError?: boolean; structuredContent?: unknown; _meta?: Record<string, unknown>; content?: { type: string; text?: string }[] };

function unpack(result: ToolResult): Payload {
  if (result.isError) throw new Error(result.content?.find((item) => item.type === "text")?.text ?? "The operation failed.");
  const payload = (result.structuredContent ?? {}) as Payload;
  return { ...payload, backup: result._meta?.backup };
}

function Graph({ view, onSelect }: { view: View; onSelect: (id: string) => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const points = view.topics.map(({ id }, index) => ({
    id,
    x: 145 + Math.cos(index * 2.39996) * 150 + 245,
    y: 115 + index * 75,
  }));
  const height = Math.max(340, view.topics.length * 75 + 150);
  useEffect(() => {
    const context = canvas.current?.getContext("2d");
    if (!context) return;
    context.clearRect(0, 0, 780, height);
    context.strokeStyle = "#6c9c89";
    context.lineWidth = 1.5;
    for (const relation of view.relations) {
      const from = points.find(({ id }) => id === relation.fromId);
      const to = points.find(({ id }) => id === relation.toId);
      if (!from || !to) continue;
      context.beginPath();
      context.moveTo(from.x, from.y);
      context.lineTo(to.x, to.y);
      context.stroke();
    }
  }, [height, points, view.relations]);
  return <div className="graph-scroll"><div className="graph" style={{ height }}>
    <canvas ref={canvas} width={780} height={height} aria-hidden="true" />
    {view.topics.map((topic, index) => <button key={topic.id} className="node"
      style={{ left: `${points[index].x / 780 * 100}%`, top: points[index].y }} onClick={() => onSelect(topic.id)}>{topic.title}</button>)}
  </div></div>;
}

function Atlas() {
  const [view, setView] = useState<View>({ topics: [], relations: [] });
  const [draft, setDraft] = useState<Draft>();
  const [detail, setDetail] = useState<Detail>();
  const [selected, setSelected] = useState<Record<number, string>>({});
  const [source, setSource] = useState("");
  const [format, setFormat] = useState<"text" | "json">("text");
  const [query, setQuery] = useState("");
  const [entry, setEntry] = useState("");
  const [entryKind, setEntryKind] = useState<"action" | "decision">("action");
  const [sourceMessageId, setSourceMessageId] = useState("");
  const [panel, setPanel] = useState<"topics" | "graph">("topics");
  const [display, setDisplay] = useState("inline");
  const [backup, setBackup] = useState("");
  const [pending, setPending] = useState(false);
  const [notice, setNotice] = useState("");
  const [problem, setProblem] = useState("");
  const [confirmation, setConfirmation] = useState<"complete" | "delete-topic" | "delete-all" | "merge">();
  const [mergeTarget, setMergeTarget] = useState("");
  const [allTopics, setAllTopics] = useState<View["topics"]>([]);

  function receive(payload: Payload) {
    if (payload.view) setView(payload.view);
    if (payload.detail) setDetail(payload.detail);
    if (payload.draft) {
      setDraft(payload.draft);
      setSelected(Object.fromEntries(payload.draft.proposals.map((_, index) => [index, ""])));
    }
    if (payload.backup) setBackup(JSON.stringify(payload.backup, null, 2));
  }

  const { app, error } = useApp({
    appInfo: { name: "ConvoAtlas", version: "0.1.0" }, capabilities: {},
    onAppCreated(bridge) {
      bridge.ontoolresult = async (result) => {
        try { receive(unpack(result as ToolResult)); } catch (reason) { setProblem((reason as Error).message); }
      };
      bridge.onhostcontextchanged = (context) => {
        if (context.displayMode) setDisplay(context.displayMode);
        if (context.theme) document.documentElement.dataset.theme = context.theme;
      };
      bridge.ontoolcancelled = () => setProblem("The host cancelled the tool call.");
    },
  });

  useEffect(() => {
    const context = app?.getHostContext();
    if (context?.displayMode) setDisplay(context.displayMode);
    if (context?.theme) document.documentElement.dataset.theme = context.theme;
  }, [app]);

  async function call(name: string, args: Record<string, unknown> = {}): Promise<Payload> {
    if (!app) throw new Error("The app is still connecting.");
    return unpack(await app.callServerTool({ name, arguments: args }) as ToolResult);
  }

  async function run(work: () => Promise<void>, message = "") {
    setPending(true);
    setProblem("");
    setNotice("");
    try {
      await work();
      setNotice(message);
    } catch (reason) {
      setProblem(reason instanceof Error ? reason.message : "The operation failed.");
    } finally {
      setPending(false);
    }
  }

  function selectTopic(id: string) {
    void run(async () => {
      setSourceMessageId("");
      setEntry("");
      setConfirmation(undefined);
      receive(await call("read_topic", { id }));
    });
  }

  async function update(args: Record<string, unknown>) {
    if (!detail) return;
    receive(await call("update_topic", { id: detail.topic.id, ...args }));
    receive(await call("search_topics", { query }));
    setConfirmation(undefined);
  }

  function submitEntry() {
    if (!entry.trim() || pending) return;
    void run(async () => {
      await update({ [entryKind]: entry, sourceMessageId: sourceMessageId || undefined });
      setEntry("");
    }, entryKind === "action" ? "Milestone added." : "Decision recorded.");
  }

  function searchTopics() {
    if (pending) return;
    void run(async () => receive(await call("search_topics", { query })));
  }

  return <main className="atlas">
    <header className="masthead"><div><h1>ConvoAtlas</h1><p>Topics and evidence from your conversations</p></div>
      <button type="button" className="secondary" disabled={!app || pending} onClick={() => void run(async () => {
        const result = await app?.requestDisplayMode({ mode: display === "fullscreen" ? "inline" : "fullscreen" });
        if (!result) return;
        setDisplay(result.mode);
        if (result.mode === display) setNotice("The current host kept the existing display mode.");
      })}>{display === "fullscreen" ? "Exit fullscreen" : "Fullscreen"}</button>
    </header>
    {(!app && !error) && <p role="status">Connecting to the host…</p>}
    {(problem || error) && <p className="feedback error" role="alert">{problem || error?.message}</p>}
    {notice && <p className="feedback" role="status">{notice}</p>}
    <fieldset disabled={!app || pending} className="surface">
      <legend>Import conversation</legend>
      <label>Format <select value={format} onChange={(event) => setFormat(event.target.value as "text" | "json")}>
        <option value="text">Plain text</option><option value="json">JSON transcript</option>
      </select></label>
      <label htmlFor="transcript">Conversation text</label>
      <textarea id="transcript" value={source} maxLength={150000} rows={3} onChange={(event) => setSource(event.target.value)}
        placeholder={format === "text" ? "Paste conversation text or label paragraphs with Topic:" : '{"title":"…","messages":[{"role":"user","content":"…"}]}'} />
      <div className="row">
        <button disabled={!source.trim()} onClick={() => void run(async () => receive(await call("prepare_import", { format, input: source })))}>Review topics</button>
        <button className="secondary" onClick={() => void run(async () => receive(await call("prepare_import", { format: "sample" })))}>Try sample</button>
      </div>
    </fieldset>
    {draft && <section className="surface" aria-labelledby="review-title">
      <h2 id="review-title">Review topics</h2><p>{draft.transcript.title}</p>
      <fieldset disabled={pending} className="review">
        {draft.proposals.map((proposal, index) => <article key={index} className="proposal">
          <label><input checked={index in selected} type="checkbox" onChange={(event) => setSelected((prior) => {
            const next = { ...prior };
            if (event.target.checked) next[index] = ""; else delete next[index];
            return next;
          })} /> {proposal.title}</label>
          {proposal.conclusion && <p>{proposal.conclusion}</p>}
          <details><summary>{proposal.messageIndexes.length} source messages</summary>
            {proposal.messageIndexes.map((message) => <blockquote key={message}>{draft.transcript.messages[message].content}</blockquote>)}
          </details>
          {proposal.duplicates.length > 0 && <label>Possible duplicate <select disabled={!(index in selected)}
            value={selected[index] ?? ""} onChange={(event) => setSelected({ ...selected, [index]: event.target.value })}>
            <option value="">Create a new topic</option>
            {proposal.duplicates.map((topic) => <option value={topic.id} key={topic.id}>Link to {topic.title}</option>)}
          </select></label>}
        </article>)}
        <div className="row">
          <button disabled={!Object.keys(selected).length} onClick={() => void run(async () => {
            const choices = Object.entries(selected).map(([index, mergeInto]) => ({ index: Number(index), ...(mergeInto ? { mergeInto } : {}) }));
            receive(await call("confirm_import", { draftId: draft.id, choices, confirmed: true }));
            setDraft(undefined); setQuery("");
          }, "Selected topics saved.")}>Save selected topics</button>
          <button className="secondary" onClick={() => void run(async () => {
            await call("dismiss_import", { draftId: draft.id });
            setDraft(undefined);
          })}>Dismiss</button>
        </div>
      </fieldset>
    </section>}
    <section className="surface" aria-labelledby="topics-title">
      <div className="section-head"><h2 id="topics-title">Topics</h2>
        <div className="row" aria-label="Topic layout">
          <button className="secondary" aria-pressed={panel === "topics"} onClick={() => setPanel("topics")}>Cards</button>
          <button className="secondary" aria-pressed={panel === "graph"} onClick={() => setPanel("graph")}>Graph</button>
        </div>
      </div>
      <div className="row" role="search">
        <input value={query} placeholder="Search topics" aria-label="Search topics" onChange={(event) => setQuery(event.target.value)}
          onKeyDown={(event) => { if (event.key === "Enter" && !event.nativeEvent.isComposing && app) searchTopics(); }} />
        <button className="secondary" disabled={!app || pending} onClick={searchTopics}>Search</button>
      </div>
      {!view.topics.length && <p className="empty">{query ? "No matching topics." : "Reviewed topics will appear here."}</p>}
      {panel === "graph" && view.topics.length > 0 && <Graph view={view} onSelect={selectTopic} />}
      {panel === "topics" && <div className="cards">{view.topics.map((topic) => <button type="button" className="card"
        key={topic.id} disabled={pending} onClick={() => selectTopic(topic.id)}>
        <span className="status">{topic.status}</span><strong>{topic.title}</strong><span className="progress">{topic.progress}% milestones</span>
      </button>)}</div>}
    </section>
    {detail && <section className="surface" aria-labelledby="detail-title">
      <div className="section-head"><h2 id="detail-title">{detail.topic.title}</h2><button className="secondary" onClick={() => { setDetail(undefined); setConfirmation(undefined); }}>Close detail</button></div>
      <p>{detail.topic.summary}</p>
      <label>Status <select value={detail.topic.status} disabled={pending} onChange={(event) => {
        const status = event.target.value as Status;
        if (status === "Completed") setConfirmation("complete");
        else void run(() => update({ status }), "Status updated.");
      }}>{statuses.map((status) => <option key={status}>{status}</option>)}</select></label>
      <p><progress max={100} value={detail.topic.progress} aria-label="Milestones completed" /> {detail.topic.progress}%</p>
      <h3>Evidence</h3>
      {detail.evidence.map((item, index) => <blockquote key={index}>
        {item.conclusion && <p>{item.conclusion}</p>}{item.excerpt}<cite>{item.conversation} · {item.role}</cite>
      </blockquote>)}
      <h3>Decisions</h3>
      {detail.decisions.length ? <ul>{detail.decisions.map((item, index) => <li key={index}>{item.text} {item.sourceId && <small>· Source linked</small>}</li>)}</ul> : <p className="empty">No decisions recorded.</p>}
      <h3>Milestones</h3>
      {detail.actions.length ? <ul>{detail.actions.map((item) => <li key={item.id}>
        <label><input type="checkbox" checked={item.done} disabled={item.done || pending}
          onChange={() => void run(() => update({ completeAction: item.id }), "Milestone completed.")} /> {item.text}</label>
      </li>)}</ul> : <p className="empty">No milestones yet.</p>}
      <div className="entry">
        <select aria-label="Entry type" value={entryKind} onChange={(event) => setEntryKind(event.target.value as "action" | "decision")}>
          <option value="action">Milestone</option><option value="decision">Decision</option>
        </select>
        <input aria-label="New entry" value={entry} maxLength={entryKind === "action" ? 300 : 1000} onChange={(event) => setEntry(event.target.value)}
          onKeyDown={(event) => { if (event.key === "Enter" && !event.nativeEvent.isComposing) submitEntry(); }} />
        <select aria-label="Source message" value={sourceMessageId} onChange={(event) => setSourceMessageId(event.target.value)}>
          <option value="">Manual entry</option>
          {[...new Map(detail.evidence.map((item) => [item.messageId, item])).values()].map((item) => <option key={item.messageId} value={item.messageId}>{item.excerpt.slice(0, 80)}</option>)}
        </select>
        <button disabled={!entry.trim() || pending} onClick={submitEntry}>Add entry</button>
      </div>
      <details><summary>Activity history</summary><ul>{detail.events.map((item, index) => <li key={index}>{item.text} · <time dateTime={item.at}>{new Date(item.at).toLocaleString()}</time></li>)}</ul></details>
      <div className="row">
        <button className="secondary" disabled={pending} onClick={() => void run(async () => {
          setAllTopics((await call("search_topics")).view?.topics ?? []);
          setMergeTarget(""); setConfirmation("merge");
        })}>Merge into another topic</button>
        <button className="danger" disabled={pending} onClick={() => setConfirmation("delete-topic")}>Delete topic</button>
      </div>
    </section>}
    <section className="surface data" aria-label="Workspace data">
      <button className="secondary" disabled={!app || pending} onClick={() => void run(async () => receive(await call("export_atlas")), "Backup is ready.")}>Export backup</button>
      <button className="danger" disabled={!app || pending} onClick={() => setConfirmation("delete-all")}>Delete workspace data</button>
      {backup && <div className="backup">
        <label>Backup JSON<textarea aria-label="Backup JSON" rows={6} readOnly value={backup} /></label>
        <button className="secondary" disabled={pending} onClick={() => void run(async () => {
          if (!app?.getHostCapabilities()?.downloadFile) throw new Error("This host does not offer file downloads. Copy the JSON above to save it.");
          const response = await app.downloadFile({ contents: [{ type: "resource", resource: {
            uri: "file:///convoatlas-backup.json", mimeType: "application/json", text: backup,
          } }] });
          if (response.isError) throw new Error("The host did not save the file. Copy the JSON above to save it.");
        })}>Download JSON</button>
      </div>}
    </section>
    {confirmation && <section className="confirm" role="alertdialog" aria-modal="false" aria-labelledby="confirm-title">
      <h2 id="confirm-title">{{ complete: "Complete topic?", merge: "Merge these topics?", "delete-topic": "Delete this topic?", "delete-all": "Delete all workspace data?" }[confirmation]}</h2>
      {confirmation === "merge" && <label>Destination <select value={mergeTarget} onChange={(event) => setMergeTarget(event.target.value)}>
        <option value="">Select a topic</option>
        {allTopics.filter(({ id }) => id !== detail?.topic.id).map(({ id, title }) => <option value={id} key={id}>{title}</option>)}
      </select></label>}
      <div className="row"><button className={confirmation === "complete" ? "" : "danger"}
        disabled={pending || (confirmation === "merge" && !mergeTarget)} onClick={() => void run(async () => {
          if (confirmation === "complete") await update({ status: "Completed", confirmCompletion: true });
          else if (confirmation === "merge") {
            receive(await call("merge_topics", { fromId: detail?.topic.id, toId: mergeTarget, confirmed: true }));
            setQuery("");
          } else {
            receive(await call("delete_atlas_data", { scope: confirmation === "delete-all" ? "workspace" : "topic",
              ...(confirmation === "delete-topic" ? { id: detail?.topic.id } : {}), confirmed: true }));
            setDetail(undefined); setBackup(""); setDraft(undefined); setQuery("");
          }
          setConfirmation(undefined);
        }, "Change saved.")}>Confirm</button>
        <button className="secondary" onClick={() => setConfirmation(undefined)}>Cancel</button></div>
    </section>}
  </main>;
}

createRoot(document.getElementById("root")!).render(<Atlas />);
