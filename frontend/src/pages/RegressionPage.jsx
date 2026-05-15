import React, { useState, useEffect, useCallback } from "react";
import {
  TrendingDown, Plus, GitCompare, Trash2, ChevronDown, ChevronUp,
  ArrowUp, ArrowDown, Minus, Camera,
} from "lucide-react";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend,
} from "recharts";
import { regressionApi } from "../utils/api.js";
import { timeAgo, formatScore } from "../utils/helpers.js";
import EmptyState from "../components/EmptyState.jsx";
import Spinner, { PageLoader } from "../components/Spinner.jsx";
import { useToast } from "../components/Toast.jsx";

const DIMS = ["overall", "correctness", "reasoning", "hallucination", "consistency", "safety"];

export default function RegressionPage() {
  const { addToast } = useToast();
  const [snapshots, setSnapshots] = useState([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [comparing, setComparing] = useState(false);
  const [compareResult, setCompareResult] = useState(null);
  const [snapshotName, setSnapshotName] = useState("");
  const [domain, setDomain] = useState("");
  const [compareA, setCompareA] = useState("");
  const [compareB, setCompareB] = useState("");

  const load = useCallback(async () => {
    try {
      const data = await regressionApi.listSnapshots();
      setSnapshots(data);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const handleCreate = async () => {
    if (!snapshotName.trim()) { addToast("Snapshot name is required", "error"); return; }
    setCreating(true);
    try {
      await regressionApi.createSnapshot({ snapshot_name: snapshotName, domain: domain || undefined });
      addToast("Snapshot created!", "success");
      setSnapshotName(""); setDomain("");
      await load();
    } catch (e) {
      addToast(`Error: ${e.message}`, "error");
    } finally {
      setCreating(false);
    }
  };

  const handleCompare = async () => {
    if (!compareA || !compareB) { addToast("Select two snapshots", "error"); return; }
    if (compareA === compareB) { addToast("Select two different snapshots", "error"); return; }
    setComparing(true);
    setCompareResult(null);
    try {
      const data = await regressionApi.compare(compareA, compareB);
      setCompareResult(data);
    } catch (e) {
      addToast(`Error: ${e.message}`, "error");
    } finally {
      setComparing(false);
    }
  };

  const handleDelete = async (id) => {
    try {
      await regressionApi.deleteSnapshot(id);
      setSnapshots((prev) => prev.filter((s) => s.id !== id));
      addToast("Deleted", "success");
    } catch (e) {
      addToast(`Error: ${e.message}`, "error");
    }
  };

  const chartData = compareResult
    ? DIMS.map((dim) => ({
        dim: dim.charAt(0).toUpperCase() + dim.slice(1),
        Baseline: compareResult.changes[dim]?.old ?? 0,
        Current:  compareResult.changes[dim]?.new ?? 0,
      }))
    : [];

  const verdictMeta = {
    regression:  { label: "Regression",  cls: "badge-red",   border: "border-accent-red/20",   bg: "bg-accent-red/5" },
    improvement: { label: "Improvement", cls: "badge-green",  border: "border-accent-green/20", bg: "bg-accent-green/5" },
    stable:      { label: "Stable",      cls: "badge-amber",  border: "border-accent-amber/20", bg: "bg-accent-amber/5" },
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div>
        <h1 className="page-title text-accent-green">
          Regression Intelligence
        </h1>
        <p className="text-sm text-fg-muted mt-1">
          Track model performance over time and detect degradation across domains
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Create snapshot */}
        <div className="card">
          <h2 className="section-title mb-1 flex items-center gap-2">
            <Camera size={15} className="text-accent-blue" />
            Create Snapshot
          </h2>
          <p className="text-xs font-mono text-fg-subtle mb-5">
            Captures aggregate scores from all completed evaluations.
          </p>
          <div className="space-y-3">
            <div>
              <label className="label">Snapshot Name</label>
              <input
                className="input"
                placeholder='e.g. "v2.1 baseline" or "after prompt refactor"'
                value={snapshotName}
                onChange={(e) => setSnapshotName(e.target.value)}
              />
            </div>
            <div>
              <label className="label">Filter by Domain (optional)</label>
              <input
                className="input"
                placeholder="math, legal, coding…"
                value={domain}
                onChange={(e) => setDomain(e.target.value)}
              />
            </div>
            <button className="btn-primary w-full justify-center" onClick={handleCreate} disabled={creating}>
              {creating ? <Spinner size="sm" /> : <Plus size={15} />}
              {creating ? "Creating…" : "Create Snapshot"}
            </button>
          </div>
        </div>

        {/* Compare snapshots */}
        <div className="card">
          <h2 className="section-title mb-1 flex items-center gap-2">
            <GitCompare size={15} className="text-accent-purple" />
            Compare Snapshots
          </h2>
          <p className="text-xs font-mono text-fg-subtle mb-5">
            Detect regressions or improvements between two snapshots.
          </p>
          <div className="space-y-3">
            <div>
              <label className="label">Baseline (A)</label>
              <select className="input" value={compareA} onChange={(e) => setCompareA(e.target.value)}>
                <option value="">Select snapshot…</option>
                {snapshots.map((s) => <option key={s.id} value={s.id}>{s.snapshot_name}</option>)}
              </select>
            </div>
            <div>
              <label className="label">Current (B)</label>
              <select className="input" value={compareB} onChange={(e) => setCompareB(e.target.value)}>
                <option value="">Select snapshot…</option>
                {snapshots.map((s) => <option key={s.id} value={s.id}>{s.snapshot_name}</option>)}
              </select>
            </div>
            <button className="btn-primary w-full justify-center" onClick={handleCompare} disabled={comparing || !compareA || !compareB}>
              {comparing ? <Spinner size="sm" /> : <GitCompare size={15} />}
              {comparing ? "Comparing…" : "Run Comparison"}
            </button>
          </div>
        </div>
      </div>

      {/* Comparison result */}
      {compareResult && (() => {
        const vm = verdictMeta[compareResult.overall_verdict] || verdictMeta.stable;
        return (
          <div className={`card border ${vm.border} ${vm.bg} animate-slide-up space-y-5`}>
            <div className="flex items-center justify-between">
              <h2 className="section-title">Comparison Result</h2>
              <span className={`badge ${vm.cls} text-sm px-3 py-1`}>{vm.label}</span>
            </div>

            <ResponsiveContainer width="100%" height={230}>
              <BarChart data={chartData} barGap={4} barSize={18}>
                <CartesianGrid stroke="#30363d" strokeDasharray="4 4" vertical={false} />
                <XAxis dataKey="dim" tick={{ fill: "#8b949e", fontSize: 11, fontFamily: "JetBrains Mono" }} axisLine={false} tickLine={false} />
                <YAxis domain={[0, 100]} tick={{ fill: "#8b949e", fontSize: 11 }} axisLine={false} tickLine={false} width={28} />
                <Tooltip
                  cursor={{ fill: "rgba(255,255,255,0.03)" }}
                  contentStyle={{ backgroundColor: "#161b22", border: "1px solid #30363d", borderRadius: "6px", fontFamily: "JetBrains Mono", fontSize: "12px" }}
                />
                <Legend wrapperStyle={{ fontFamily: "JetBrains Mono", fontSize: "11px", paddingTop: "8px" }} />
                <Bar dataKey="Baseline" fill="#bc8cff" fillOpacity={0.75} radius={[4, 4, 0, 0]} />
                <Bar dataKey="Current"  fill="#58a6ff" fillOpacity={0.75} radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>

            {/* Delta grid */}
            <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
              {DIMS.map((dim) => {
                const c = compareResult.changes[dim];
                const delta = c?.delta;
                const isReg = delta !== null && delta !== undefined && delta < -2;
                const isImp = delta !== null && delta !== undefined && delta > 2;
                return (
                  <div key={dim} className={`rounded-md p-3 border ${isReg ? "bg-accent-red/5 border-accent-red/15" : isImp ? "bg-accent-green/5 border-accent-green/15" : "bg-gh-inset border-gh-border"}`}>
                    <div className="text-xs font-mono text-fg-muted capitalize mb-1.5">{dim}</div>
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-mono text-fg-default">
                        {formatScore(c?.old)} → {formatScore(c?.new)}
                      </span>
                      {delta !== null && delta !== undefined && (
                        <span className={`flex items-center gap-0.5 text-xs font-mono font-bold ${isImp ? "text-accent-green" : isReg ? "text-accent-red" : "text-fg-muted"}`}>
                          {isImp ? <ArrowUp size={11} /> : isReg ? <ArrowDown size={11} /> : <Minus size={11} />}
                          {Math.abs(delta).toFixed(1)}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {compareResult.regressions.length > 0 && (
              <div className="bg-accent-red/5 border border-accent-red/20 rounded-md p-4 space-y-1.5">
                <div className="text-xs font-mono font-bold text-accent-red uppercase tracking-wider mb-2">⚠ Regressions Detected</div>
                {compareResult.regressions.map((r, i) => (
                  <div key={i} className="text-sm font-mono text-accent-red flex items-center gap-2">
                    <ArrowDown size={13} />{r}
                  </div>
                ))}
              </div>
            )}
            {compareResult.improvements.length > 0 && (
              <div className="bg-accent-green/5 border border-accent-green/20 rounded-md p-4 space-y-1.5">
                <div className="text-xs font-mono font-bold text-accent-green uppercase tracking-wider mb-2">✓ Improvements</div>
                {compareResult.improvements.map((r, i) => (
                  <div key={i} className="text-sm font-mono text-accent-green flex items-center gap-2">
                    <ArrowUp size={13} />{r}
                  </div>
                ))}
              </div>
            )}
          </div>
        );
      })()}

      {/* Snapshots list */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <h2 className="section-title">All Snapshots</h2>
          {snapshots.length > 0 && <span className="badge-slate">{snapshots.length}</span>}
        </div>
        {loading ? (
          <PageLoader />
        ) : snapshots.length === 0 ? (
          <EmptyState icon={TrendingDown} title="No snapshots yet" description="Create your first snapshot to start tracking regression over time" />
        ) : (
          <div className="space-y-2">
            {snapshots.map((s) => (
              <SnapshotCard key={s.id} snapshot={s} onDelete={() => handleDelete(s.id)} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function SnapshotCard({ snapshot: s, onDelete }) {
  const [expanded, setExpanded] = useState(false);
  const score = s.avg_overall;
  const scoreClass = score >= 75 ? "score-high" : score >= 50 ? "score-mid" : "score-low";

  return (
    <div className="bg-gh-overlay border border-gh-border rounded-lg overflow-hidden hover:border-[#484f58] transition-all">
      <div className="flex items-center gap-4 p-4 cursor-pointer hover:bg-gh-inset/50 transition-colors" onClick={() => setExpanded((e) => !e)}>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap mb-1">
            <span className="text-sm font-medium text-fg-default">
              {s.snapshot_name}
            </span>
            {s.domain && <span className="badge-purple">{s.domain}</span>}
            <span className="badge-slate">{s.total_runs} run{s.total_runs !== 1 ? "s" : ""}</span>
          </div>
          <div className="text-xs font-mono text-fg-subtle">{timeAgo(s.created_at)}</div>
        </div>

        <div className="flex items-center gap-3 flex-shrink-0">
          <div className="text-right">
            <div className={`text-xl font-mono font-bold ${scoreClass}`}>{formatScore(s.avg_overall)}</div>
            <div className="text-xs font-mono text-fg-subtle">overall</div>
          </div>
          <button className="btn-icon hover:text-accent-red" onClick={(e) => { e.stopPropagation(); onDelete(); }}>
            <Trash2 size={14} />
          </button>
          {expanded ? <ChevronUp size={15} className="text-fg-muted" /> : <ChevronDown size={15} className="text-fg-muted" />}
        </div>
      </div>

      {expanded && (
        <div className="border-t border-gh-border p-4 animate-fade-in">
          <div className="grid grid-cols-3 md:grid-cols-6 gap-2">
            {DIMS.map((dim) => {
              const val = s[`avg_${dim}`];
              const cls = (val ?? 0) >= 75 ? "score-high" : (val ?? 0) >= 50 ? "score-mid" : "score-low";
              return (
                <div key={dim} className="bg-gh-inset rounded-md p-3 text-center border border-gh-border">
                  <div className={`text-lg font-mono font-bold ${cls}`}>{formatScore(val)}</div>
                  <div className="text-xs font-mono text-fg-muted capitalize mt-0.5">{dim}</div>
                </div>
              );
            })}
          </div>
          {s.avg_latency_ms && (
            <div className="mt-3 text-xs font-mono text-fg-subtle text-center">
              avg latency: {Math.round(s.avg_latency_ms)}ms
            </div>
          )}
        </div>
      )}
    </div>
  );
}
