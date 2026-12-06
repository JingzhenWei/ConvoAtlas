import { useEffect, useState } from "react";
import { categories, extraSamples, type Category, type Draft } from "../domain.js";
import type { ConfirmChoice } from "../store.js";

export function ImportPanel({
  appReady,
  deepSeekAvailable,
  pending,
  onPrepare,
}: {
  appReady: boolean;
  deepSeekAvailable: boolean;
  pending: boolean;
  onPrepare: (args: { format: "sample" | "text" | "json"; input?: string; confirmDeepSeek?: true }) => Promise<void>;
}) {
  const [source, setSource] = useState("");
  const [format, setFormat] = useState<"text" | "json">("text");

  return (
    <fieldset disabled={!appReady || pending} className="surface">
      <legend>Import conversation</legend>
      <div className="row">
        <label>
          Format{" "}
          <select value={format} onChange={(event) => setFormat(event.target.value as "text" | "json")}>
            <option value="text">Plain text</option>
            <option value="json">JSON transcript</option>
          </select>
        </label>
        <label className="file-upload secondary sm">
          Upload .txt/.json
          <input
            type="file"
            accept=".txt,.md,.json,text/plain,application/json"
            hidden
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (!file) return;
              if (file.name.endsWith(".json")) setFormat("json");
              else setFormat("text");
              void file.text().then((text) => setSource(text.slice(0, 150_000)));
              event.target.value = "";
            }}
          />
        </label>
      </div>
      <label htmlFor="transcript">Conversation text</label>
      <textarea
        id="transcript"
        value={source}
        maxLength={150000}
        rows={3}
        onChange={(event) => setSource(event.target.value)}
        placeholder={
          format === "text"
            ? "Paste conversation text or label paragraphs with Topic:"
            : '{"title":"…","messages":[{"role":"user","content":"…"}]}'
        }
      />
      {deepSeekAvailable && <p className="muted-sm">Choosing Review with DeepSeek sends this transcript to DeepSeek.</p>}
      <div className="row">
        <button type="button" disabled={!source.trim()} onClick={() => void onPrepare({ format, input: source })}>
          Review topics
        </button>
        {deepSeekAvailable && (
          <button type="button" className="secondary" disabled={!source.trim()} onClick={() => void onPrepare({ format, input: source, confirmDeepSeek: true })}>
            Review with DeepSeek
          </button>
        )}
        <button type="button" className="secondary" onClick={() => void onPrepare({ format: "sample" })}>
          Try sample
        </button>
        <button
          type="button"
          className="secondary sm"
          onClick={() => void onPrepare({ format: "json", input: JSON.stringify(extraSamples.architecture) })}
        >
          Architecture demo
        </button>
        <button
          type="button"
          className="secondary sm"
          onClick={() => void onPrepare({ format: "json", input: JSON.stringify(extraSamples.multilingual) })}
        >
          ZH/EN demo
        </button>
      </div>
    </fieldset>
  );
}

export function ReviewDraftPanel({
  draft,
  pending,
  onConfirm,
  onDismiss,
}: {
  draft: Draft;
  pending: boolean;
  onConfirm: (choices: ConfirmChoice[]) => Promise<void>;
  onDismiss: (draftId: string) => Promise<void>;
}) {
  const [selected, setSelected] = useState<Record<number, string>>({});
  const [titles, setTitles] = useState<Record<number, string>>({});
  const [cats, setCats] = useState<Record<number, Category>>({});
  const [tagsMap, setTagsMap] = useState<Record<number, string>>({});
  const [checkedCues, setCheckedCues] = useState<Record<string, boolean>>({});

  useEffect(() => {
    setSelected(Object.fromEntries(draft.proposals.map((_, index) => [index, ""])));
    setTitles(Object.fromEntries(draft.proposals.map((p, index) => [index, p.title])));
    setCats(Object.fromEntries(draft.proposals.map((p, index) => [index, p.category])));
    setTagsMap(Object.fromEntries(draft.proposals.map((p, index) => [index, p.tags.join(", ")])));
    const cues: Record<string, boolean> = {};
    draft.proposals.forEach((p, idx) => {
      p.suggestedDecisions.forEach((_, j) => {
        cues[`d-${idx}-${j}`] = true;
      });
      p.suggestedActions.forEach((_, j) => {
        cues[`a-${idx}-${j}`] = true;
      });
    });
    setCheckedCues(cues);
  }, [draft]);

  return (
    <section className="surface review-surface" aria-labelledby="review-title">
      <div className="section-head">
        <div>
          <h2 id="review-title">Review topics</h2>
          <p className="muted-sm">{draft.transcript.title} · {draft.proposals.length} proposed topics</p>
        </div>
        <span className="pill">Requires your approval</span>
      </div>

      <fieldset disabled={pending} className="review">
        {draft.proposals.map((proposal, index) => {
          const isChecked = index in selected;
          return (
            <article key={index} className="proposal">
              <div className="proposal-head">
                <label>
                  <input
                    checked={isChecked}
                    type="checkbox"
                    onChange={(event) =>
                      setSelected((prior) => {
                        const next = { ...prior };
                        if (event.target.checked) next[index] = "";
                        else delete next[index];
                        return next;
                      })
                    }
                  />{" "}
                  {proposal.title}
                </label>
                <span className="pill">{cats[index] ?? proposal.category}</span>
              </div>

              {isChecked && (
                <div className="proposal-edit-row">
                  <input
                    aria-label={`Proposal title ${index + 1}`}
                    value={titles[index] ?? proposal.title}
                    maxLength={100}
                    onChange={(e) => setTitles({ ...titles, [index]: e.target.value })}
                  />
                  <select
                    aria-label={`Proposal category ${index + 1}`}
                    value={cats[index] ?? proposal.category}
                    onChange={(e) => setCats({ ...cats, [index]: e.target.value as Category })}
                  >
                    {categories.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                  <input
                    aria-label={`Proposal tags ${index + 1}`}
                    placeholder="tags…"
                    value={tagsMap[index] ?? ""}
                    onChange={(e) => setTagsMap({ ...tagsMap, [index]: e.target.value })}
                  />
                </div>
              )}

              {proposal.conclusion && <p>{proposal.conclusion}</p>}

              {(proposal.suggestedDecisions.length > 0 || proposal.suggestedActions.length > 0) && (
                <div className="cues-box">
                  {proposal.suggestedDecisions.map((d, j) => (
                    <label key={`d-${j}`} className="cue-item">
                      <input
                        type="checkbox"
                        checked={Boolean(checkedCues[`d-${index}-${j}`])}
                        onChange={(e) => setCheckedCues({ ...checkedCues, [`d-${index}-${j}`]: e.target.checked })}
                      />
                      <span className="pill">Decision</span> {d}
                    </label>
                  ))}
                  {proposal.suggestedActions.map((a, j) => (
                    <label key={`a-${j}`} className="cue-item">
                      <input
                        type="checkbox"
                        checked={Boolean(checkedCues[`a-${index}-${j}`])}
                        onChange={(e) => setCheckedCues({ ...checkedCues, [`a-${index}-${j}`]: e.target.checked })}
                      />
                      <span className="pill">Milestone</span> {a}
                    </label>
                  ))}
                </div>
              )}

              <details>
                <summary>{proposal.messageIndexes.length} source messages</summary>
                {proposal.messageIndexes.map((message) => (
                  <blockquote key={message}>{draft.transcript.messages[message].content}</blockquote>
                ))}
              </details>

              {proposal.duplicates.length > 0 && (
                <label className="duplicate-box">
                  Possible duplicate{" "}
                  <select
                    disabled={!isChecked}
                    value={selected[index] ?? ""}
                    onChange={(event) => setSelected({ ...selected, [index]: event.target.value })}
                  >
                    <option value="">Create a new topic</option>
                    {proposal.duplicates.map((topic) => (
                      <option value={topic.id} key={topic.id}>
                        Link to {topic.title} ({Math.round(topic.score * 100)}%)
                      </option>
                    ))}
                  </select>
                </label>
              )}
            </article>
          );
        })}

        <div className="row">
          <button
            type="button"
            disabled={!Object.keys(selected).length}
            onClick={() => {
              const choices: ConfirmChoice[] = Object.entries(selected).map(([idxStr, mergeInto]) => {
                const index = Number(idxStr);
                const proposal = draft.proposals[index];
                return {
                  index,
                  ...(mergeInto ? { mergeInto } : {}),
                  title: (titles[index] ?? proposal.title).trim() || proposal.title,
                  category: cats[index] ?? proposal.category,
                  tags: (tagsMap[index] ?? "")
                    .split(",")
                    .map((t) => t.trim())
                    .filter(Boolean),
                  includeDecisions: proposal.suggestedDecisions.filter((_, j) => checkedCues[`d-${index}-${j}`]),
                  includeActions: proposal.suggestedActions.filter((_, j) => checkedCues[`a-${index}-${j}`]),
                };
              });
              void onConfirm(choices);
            }}
          >
            Save selected topics
          </button>
          <button type="button" className="secondary" onClick={() => void onDismiss(draft.id)}>
            Dismiss
          </button>
        </div>
      </fieldset>
    </section>
  );
}
