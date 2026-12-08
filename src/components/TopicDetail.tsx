import { useState } from "react";
import { categories, relationTypes, statuses, type Category, type Detail, type RelationType, type Status, type View } from "../domain.js";

export function TopicDetail({
  detail,
  allTopics,
  pending,
  onClose,
  onSelectTopic,
  onUpdate,
  onRequestComplete,
  onRequestMerge,
  onRequestDelete,
  onLink,
  onUnlink,
}: {
  detail: Detail;
  allTopics: View["topics"];
  pending: boolean;
  onClose: () => void;
  onSelectTopic: (id: string) => void;
  onUpdate: (args: Record<string, unknown>, message?: string) => Promise<void>;
  onRequestComplete: () => void;
  onRequestMerge: () => void;
  onRequestDelete: () => void;
  onLink: (fromId: string, toId: string, relationType: RelationType) => Promise<void>;
  onUnlink: (fromId: string, toId: string) => Promise<void>;
}) {
  const [entry, setEntry] = useState("");
  const [entryKind, setEntryKind] = useState<"action" | "decision">("action");
  const [sourceMessageId, setSourceMessageId] = useState("");
  const [editingMeta, setEditingMeta] = useState(false);
  const [editTitle, setEditTitle] = useState(detail.topic.title);
  const [editSummary, setEditSummary] = useState(detail.topic.summary);
  const [editCategory, setEditCategory] = useState<Category>(detail.topic.category);
  const [editTags, setEditTags] = useState(detail.topic.tags.join(", "));
  const [linkTarget, setLinkTarget] = useState("");
  const [linkType, setLinkType] = useState<RelationType>("related");

  function submitEntry() {
    if (!entry.trim() || pending) return;
    const text = entry.trim();
    void onUpdate(
      { [entryKind]: text, sourceMessageId: sourceMessageId || undefined },
      entryKind === "action" ? "Milestone added." : "Decision recorded.",
    ).then(() => setEntry(""));
  }

  return (
    <section className="surface detail-panel" aria-labelledby="detail-title">
      <div className="section-head">
        <div>
          <div className="row">
            <span className={`status status-${detail.topic.status.toLowerCase()}`}>{detail.topic.status}</span>
            <span className="pill">{detail.topic.category}</span>
            <span className="mono-badge">v{detail.topic.version}</span>
          </div>
          <h2 id="detail-title">{detail.topic.title}</h2>
        </div>
        <div className="row">
          <button
            type="button"
            className="secondary sm"
            disabled={pending}
            onClick={() => {
              setEditTitle(detail.topic.title);
              setEditSummary(detail.topic.summary);
              setEditCategory(detail.topic.category);
              setEditTags(detail.topic.tags.join(", "));
              setEditingMeta((v) => !v);
            }}
          >
            {editingMeta ? "Cancel edit" : "Edit metadata"}
          </button>
          <button type="button" className="secondary sm" onClick={onClose}>
            Close detail
          </button>
        </div>
      </div>

      {editingMeta ? (
        <div className="edit-box">
          <label>
            Title
            <input value={editTitle} maxLength={100} onChange={(e) => setEditTitle(e.target.value)} />
          </label>
          <label>
            Summary
            <textarea rows={2} maxLength={500} value={editSummary} onChange={(e) => setEditSummary(e.target.value)} />
          </label>
          <div className="row">
            <label>
              Category
              <select value={editCategory} onChange={(e) => setEditCategory(e.target.value as Category)}>
                {categories.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </label>
            <label className="grow">
              Tags (comma separated)
              <input value={editTags} placeholder="mcp, security, docs" onChange={(e) => setEditTags(e.target.value)} />
            </label>
          </div>
          <div className="row">
            <button
              type="button"
              disabled={pending || !editTitle.trim() || !editSummary.trim()}
              onClick={() =>
                void onUpdate(
                  {
                    title: editTitle.trim(),
                    summary: editSummary.trim(),
                    category: editCategory,
                    tags: editTags
                      .split(",")
                      .map((t) => t.trim())
                      .filter(Boolean),
                    expectedVersion: detail.topic.version,
                  },
                  "Topic metadata updated.",
                ).then(() => setEditingMeta(false))
              }
            >
              Save changes
            </button>
          </div>
        </div>
      ) : (
        <>
          <p className="detail-summary">{detail.topic.summary}</p>
          {detail.topic.tags.length > 0 && (
            <div className="row">
              {detail.topic.tags.map((tag) => (
                <span key={tag} className="tag-chip">
                  #{tag}
                </span>
              ))}
            </div>
          )}
        </>
      )}

      <div className="detail-controls">
        <label>
          Status{" "}
          <select
            value={detail.topic.status}
            disabled={pending}
            onChange={(event) => {
              const status = event.target.value as Status;
              if (status === "Completed") onRequestComplete();
              else void onUpdate({ status }, "Status updated.");
            }}
          >
            {statuses.map((status) => (
              <option key={status}>{status}</option>
            ))}
          </select>
        </label>
        <div className="progress-wrap">
          <progress max={100} value={detail.topic.progress} aria-label="Milestones completed" />
          <span>{detail.topic.progress}%</span>
        </div>
      </div>

      <div className="detail-grid">
        <div className="detail-block">
          <h3>Evidence ({detail.evidence.length})</h3>
          {detail.evidence.map((item, index) => (
            <blockquote key={index}>
              {item.conclusion && <p className="conclusion-text">{item.conclusion}</p>}
              {item.excerpt}
              <cite>
                {item.conversation} · {item.role}
              </cite>
            </blockquote>
          ))}
        </div>

        <div className="detail-block">
          <h3>Milestones ({detail.actions.filter((a) => a.done).length}/{detail.actions.length})</h3>
          {detail.actions.length ? (
            <ul className="item-list">
              {detail.actions.map((item) => (
                <li key={item.id} className="item-row">
                  <label className="grow">
                    <input
                      type="checkbox"
                      checked={item.done}
                      disabled={pending}
                      onChange={() =>
                        void onUpdate(
                          item.done ? { reopenAction: item.id } : { completeAction: item.id },
                          item.done ? "Milestone reopened." : "Milestone completed.",
                        )
                      }
                    />{" "}
                    <span className={item.done ? "done-text" : ""}>{item.text}</span>
                  </label>
                  <button
                    type="button"
                    className="ghost sm"
                    aria-label={`Remove milestone ${item.text}`}
                    disabled={pending}
                    onClick={() => void onUpdate({ removeActionId: item.id }, "Milestone removed.")}
                  >
                    ×
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="empty">No milestones yet.</p>
          )}

          <h3>Decisions ({detail.decisions.length})</h3>
          {detail.decisions.length ? (
            <ul className="item-list">
              {detail.decisions.map((item) => (
                <li key={item.id} className="item-row">
                  <span className="grow">
                    {item.text} {item.sourceId && <small className="muted-sm">· Source linked</small>}
                  </span>
                  <button
                    type="button"
                    className="ghost sm"
                    aria-label={`Remove decision ${item.text}`}
                    disabled={pending}
                    onClick={() => void onUpdate({ removeDecisionId: item.id }, "Decision removed.")}
                  >
                    ×
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="empty">No decisions recorded.</p>
          )}
        </div>
      </div>

      <div className="entry">
        <select aria-label="Entry type" value={entryKind} onChange={(event) => setEntryKind(event.target.value as "action" | "decision")}>
          <option value="action">Milestone</option>
          <option value="decision">Decision</option>
        </select>
        <input
          aria-label="New entry"
          placeholder={entryKind === "action" ? "Add a milestone…" : "Record a confirmed decision…"}
          value={entry}
          maxLength={entryKind === "action" ? 300 : 1000}
          onChange={(event) => setEntry(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.nativeEvent.isComposing) submitEntry();
          }}
        />
        <select aria-label="Source message" value={sourceMessageId} onChange={(event) => setSourceMessageId(event.target.value)}>
          <option value="">Manual entry</option>
          {[...new Map(detail.evidence.map((item) => [item.messageId, item])).values()].map((item) => (
            <option key={item.messageId} value={item.messageId}>
              {item.excerpt.slice(0, 80)}
            </option>
          ))}
        </select>
        <button type="button" disabled={!entry.trim() || pending} onClick={submitEntry}>
          Add entry
        </button>
      </div>

      <div className="relations-box">
        <h3>Related Topics ({detail.relations.length})</h3>
        {detail.relations.length > 0 && (
          <div className="row">
            {detail.relations.map((rel) => (
              <span key={`${rel.topicId}-${rel.relationType}`} className="relation-chip">
                <button type="button" className="link-btn" onClick={() => onSelectTopic(rel.topicId)}>
                  {rel.relationType.replace("_", " ")}: {rel.title}
                </button>
                <button
                  type="button"
                  className="ghost sm"
                  aria-label={`Unlink ${rel.title}`}
                  disabled={pending}
                  onClick={() => void onUnlink(detail.topic.id, rel.topicId)}
                >
                  ×
                </button>
              </span>
            ))}
          </div>
        )}
        {allTopics.length > 1 && (
          <div className="row">
            <select aria-label="Link topic target" value={linkTarget} onChange={(e) => setLinkTarget(e.target.value)}>
              <option value="">Connect another topic…</option>
              {allTopics
                .filter((t) => t.id !== detail.topic.id)
                .map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.title}
                  </option>
                ))}
            </select>
            <select aria-label="Link relation type" value={linkType} onChange={(e) => setLinkType(e.target.value as RelationType)}>
              {relationTypes.map((rt) => (
                <option key={rt} value={rt}>
                  {rt.replace("_", " ")}
                </option>
              ))}
            </select>
            <button
              type="button"
              className="secondary sm"
              disabled={pending || !linkTarget}
              onClick={() => {
                if (!linkTarget) return;
                void onLink(detail.topic.id, linkTarget, linkType).then(() => setLinkTarget(""));
              }}
            >
              Add relation
            </button>
          </div>
        )}
      </div>

      <details>
        <summary>Activity history ({detail.events.length})</summary>
        <ul>
          {detail.events.map((item, index) => (
            <li key={index}>
              {item.text} · <time dateTime={item.at}>{new Date(item.at).toLocaleString()}</time>
            </li>
          ))}
        </ul>
      </details>

      <div className="row">
        <button type="button" className="secondary" disabled={pending} onClick={onRequestMerge}>
          Merge into another topic
        </button>
        <button type="button" className="danger" disabled={pending} onClick={onRequestDelete}>
          Delete topic
        </button>
      </div>
    </section>
  );
}
