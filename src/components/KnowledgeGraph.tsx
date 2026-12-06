import { useEffect, useMemo, useRef, useState } from "react";
import { relationTypes, statuses, type RelationType, type Status, type Topic, type View } from "../domain.js";

const STATUS_COLOR: Record<Status, string> = {
  Inbox: "#64748b",
  Active: "#0d9488",
  Blocked: "#dc2626",
  Waiting: "#d97706",
  Review: "#6366f1",
  Completed: "#16a34a",
  Archived: "#78716c",
};

type Point = { x: number; y: number };

function initialPositions(topics: Topic[], width: number, height: number): Record<string, Point> {
  const cx = width / 2;
  const cy = height / 2;
  const radiusX = Math.min(260, width * 0.34);
  const radiusY = Math.min(180, height * 0.34);
  const map: Record<string, Point> = {};
  topics.forEach((topic, index) => {
    if (topics.length === 1) {
      map[topic.id] = { x: cx, y: cy };
      return;
    }
    const angle = (index / topics.length) * Math.PI * 2 - Math.PI / 2;
    const ring = index % 2 === 0 ? 1 : 0.68;
    map[topic.id] = {
      x: cx + Math.cos(angle) * radiusX * ring,
      y: cy + Math.sin(angle) * radiusY * ring,
    };
  });
  return map;
}

export function KnowledgeGraph({
  view,
  selectedId,
  pending,
  onSelect,
  onLink,
  onUnlink,
}: {
  view: View;
  selectedId?: string;
  pending: boolean;
  onSelect: (id: string) => void;
  onLink?: (fromId: string, toId: string, relationType: RelationType) => Promise<void>;
  onUnlink?: (fromId: string, toId: string) => Promise<void>;
}) {
  const width = 860;
  const height = 460;
  const [positions, setPositions] = useState<Record<string, Point>>(() => initialPositions(view.topics, width, height));
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState<Point>({ x: 0, y: 0 });
  const [focusQuery, setFocusQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<Status | "">("");
  const [linkTarget, setLinkTarget] = useState("");
  const [linkType, setLinkType] = useState<RelationType>("related");

  const dragState = useRef<{
    kind: "node" | "pan";
    id?: string;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    moved: boolean;
  } | null>(null);

  useEffect(() => {
    setPositions((prev) => {
      const defaults = initialPositions(view.topics, width, height);
      const next: Record<string, Point> = {};
      for (const topic of view.topics) {
        next[topic.id] = prev[topic.id] ?? defaults[topic.id];
      }
      return next;
    });
  }, [view.topics]);

  const visibleTopics = useMemo(() => {
    const q = focusQuery.trim().toLowerCase();
    return view.topics.filter((topic) => {
      if (statusFilter && topic.status !== statusFilter) return false;
      if (!q) return true;
      return `${topic.title} ${topic.category} ${topic.tags.join(" ")}`.toLowerCase().includes(q);
    });
  }, [focusQuery, statusFilter, view.topics]);

  const visibleIds = useMemo(() => new Set(visibleTopics.map((t) => t.id)), [visibleTopics]);
  const selectedTopic = view.topics.find((t) => t.id === selectedId);
  const connectedIds = useMemo(() => {
    const set = new Set<string>();
    if (!selectedId) return set;
    set.add(selectedId);
    for (const rel of view.relations) {
      if (rel.fromId === selectedId) set.add(rel.toId);
      if (rel.toId === selectedId) set.add(rel.fromId);
    }
    return set;
  }, [selectedId, view.relations]);

  function resetLayout() {
    setPositions(initialPositions(view.topics, width, height));
    setZoom(1);
    setPan({ x: 0, y: 0 });
  }

  return (
    <div className="graph-shell">
      <div className="graph-toolbar">
        <div className="row">
          <input
            type="search"
            className="compact-input"
            placeholder="Highlight node…"
            aria-label="Highlight graph node"
            value={focusQuery}
            onChange={(e) => setFocusQuery(e.target.value)}
          />
          <select
            aria-label="Filter graph status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as Status | "")}
          >
            <option value="">All statuses</option>
            {statuses.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>
        <div className="row" role="group" aria-label="Graph zoom controls">
          <button type="button" className="secondary sm" onClick={() => setZoom((z) => Math.max(0.5, Number((z - 0.15).toFixed(2))))}>
            −
          </button>
          <span className="mono-badge">{Math.round(zoom * 100)}%</span>
          <button type="button" className="secondary sm" onClick={() => setZoom((z) => Math.min(2, Number((z + 0.15).toFixed(2))))}>
            +
          </button>
          <button type="button" className="secondary sm" onClick={resetLayout}>
            Reset view
          </button>
        </div>
      </div>

      <div
        className="graph-viewport"
        onPointerDown={(e) => {
          if ((e.target as HTMLElement).closest(".node")) return;
          dragState.current = { kind: "pan", startX: e.clientX, startY: e.clientY, origX: pan.x, origY: pan.y, moved: false };
        }}
        onPointerMove={(e) => {
          const state = dragState.current;
          if (!state) return;
          const dx = e.clientX - state.startX;
          const dy = e.clientY - state.startY;
          if (Math.abs(dx) > 3 || Math.abs(dy) > 3) state.moved = true;
          if (state.kind === "pan") {
            setPan({ x: state.origX + dx, y: state.origY + dy });
          } else if (state.kind === "node" && state.id) {
            setPositions((prev) => ({
              ...prev,
              [state.id!]: { x: state.origX + dx / zoom, y: state.origY + dy / zoom },
            }));
          }
        }}
        onPointerUp={() => {
          dragState.current = null;
        }}
      >
        <div
          className="graph-stage"
          style={{
            width,
            height,
            transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
            transformOrigin: "center center",
          }}
        >
          <svg className="graph-edges" width={width} height={height} aria-hidden="true">
            <defs>
              <marker id="atlas-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                <path d="M 0 1.5 L 9 5 L 0 8.5 z" fill="currentColor" />
              </marker>
            </defs>
            {view.relations.map((rel) => {
              if (!visibleIds.has(rel.fromId) || !visibleIds.has(rel.toId)) return null;
              const from = positions[rel.fromId];
              const to = positions[rel.toId];
              if (!from || !to) return null;
              const highlighted = selectedId && (rel.fromId === selectedId || rel.toId === selectedId);
              const mx = (from.x + to.x) / 2;
              const my = (from.y + to.y) / 2;
              const directed = rel.relationType !== "related";
              return (
                <g key={`${rel.fromId}-${rel.toId}`} className={highlighted ? "edge active" : "edge"}>
                  <line
                    x1={from.x}
                    y1={from.y}
                    x2={to.x}
                    y2={to.y}
                    markerEnd={directed ? "url(#atlas-arrow)" : undefined}
                  />
                  {rel.relationType !== "related" && (
                    <text x={mx} y={my - 5} textAnchor="middle" className="edge-label">
                      {rel.relationType.replace("_", " ")}
                    </text>
                  )}
                </g>
              );
            })}
          </svg>

          {visibleTopics.map((topic) => {
            const pos = positions[topic.id] ?? { x: width / 2, y: height / 2 };
            const isSelected = topic.id === selectedId;
            const dimmed = Boolean(selectedId && !connectedIds.has(topic.id));
            return (
              <button
                key={topic.id}
                type="button"
                className={`node ${isSelected ? "selected" : ""} ${dimmed ? "dimmed" : ""}`}
                style={{ left: pos.x, top: pos.y }}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  dragState.current = {
                    kind: "node",
                    id: topic.id,
                    startX: e.clientX,
                    startY: e.clientY,
                    origX: pos.x,
                    origY: pos.y,
                    moved: false,
                  };
                }}
                onClick={() => {
                  if (dragState.current?.moved) return;
                  onSelect(topic.id);
                }}
              >
                <span className="node-dot" style={{ background: STATUS_COLOR[topic.status] }} />
                <span className="node-title">{topic.title}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="graph-footer">
        <div className="legend" aria-label="Status legend">
          {statuses.map((s) => (
            <span key={s} className="legend-item">
              <i style={{ background: STATUS_COLOR[s] }} />
              {s}
            </span>
          ))}
        </div>

        {selectedTopic && onLink && view.topics.length > 1 && (
          <div className="row graph-linker">
            <span className="muted-sm">Link from <strong>{selectedTopic.title}</strong>:</span>
            <select aria-label="Target topic to link" value={linkTarget} onChange={(e) => setLinkTarget(e.target.value)}>
              <option value="">Choose topic…</option>
              {view.topics
                .filter((t) => t.id !== selectedTopic.id)
                .map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.title}
                  </option>
                ))}
            </select>
            <select aria-label="Relation type" value={linkType} onChange={(e) => setLinkType(e.target.value as RelationType)}>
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
                void onLink(selectedTopic.id, linkTarget, linkType).then(() => setLinkTarget(""));
              }}
            >
              Link
            </button>
            {onUnlink && linkTarget && view.relations.some((r) => (r.fromId === selectedTopic.id && r.toId === linkTarget) || (r.toId === selectedTopic.id && r.fromId === linkTarget)) && (
              <button
                type="button"
                className="danger sm"
                disabled={pending}
                onClick={() => void onUnlink(selectedTopic.id, linkTarget).then(() => setLinkTarget(""))}
              >
                Unlink
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
