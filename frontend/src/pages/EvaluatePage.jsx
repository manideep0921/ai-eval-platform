import React, { useState, useEffect, useCallback } from "react";
import {
  FlaskConical, Play, Trash2, ChevronDown, ChevronUp,
  MessageSquare, Clock, Copy, CheckCheck,
} from "lucide-react";
import { evaluationsApi } from "../utils/api.js";
import { formatScore, formatLatency, timeAgo, statusColor, DOMAINS, MODELS, truncate } from "../utils/helpers.js";
import ScoreGauge from "../components/ScoreGauge.jsx";
import EmptyState from "../components/EmptyState.jsx";
import Spinner, { PageLoader } from "../components/Spinner.jsx";
import { useToast } from "../components/Toast.jsx";
import DebateModal from "../components/DebateModal.jsx";

const MAX_PROMPT = 8000;

export default function EvaluatePage() {
  const { addToast } = useToast();
  const [runs, setRuns] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [expanded, setExpanded] = useState(null);
  const [debateTarget, setDebateTarget] = useState(null);

  const [form, setForm] = useState({
    name: "",
    prompt: "",
    model: "claude-sonnet-4-20250514",
    domain: "general",
    tags: "",
  });

  const loadRuns = useCallback(async () => {
    try {
      const data = await evaluationsApi.list({ limit: 30 });
      setRuns(data);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadRuns();
    const interval = setInterval(() => {
      setRuns((prev) => {
        if (prev.some((r) => r.status === "running" || r.status === "pending")) loadRuns();
        return prev;
      });
    }, 3000);
    return () => clearInterval(interval);
  }, [loadRuns]);

  const handleSubmit = async () => {
    if (!form.name.trim() || !form.prompt.trim()) {
      addToast("Name and prompt are required", "error");
      return;
    }
    setSubmitting(true);
    try {
      await evaluationsApi.create({
        name: form.name,
        prompt: form.prompt,
        model: form.model,
        domain: form.domain,
        tags: form.tags.split(",").map((t) => t.trim()).filter(Boolean),
      });
      addToast("Evaluation started!", "success");
      setForm({ name: "", prompt: "", model: "claude-sonnet-4-20250514", domain: "general", tags: "" });
      await loadRuns();
    } catch (e) {
      addToast(`Error: ${e.message}`, "error");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id) => {
    try {
      await evaluationsApi.delete(id);
      setRuns((prev) => prev.filter((r) => r.id !== id));
      addToast("Deleted", "success");
    } catch (e) {
      addToast(`Error: ${e.message}`, "error");
    }
  };

  const promptLen = form.prompt.length;
  const promptOverLimit = promptLen > MAX_PROMPT;

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div>
        <h1 className="page-title">Evaluation Engine</h1>
        <p className="text-sm text-fg-muted mt-1">
          Test prompts across correctness, reasoning, hallucination, consistency, and safety
        </p>
      </div>

      {/* Form card */}
      <div className="card">
        <h2 className="section-title mb-5 flex items-center gap-2">
          <FlaskConical size={15} className="text-accent-blue" />
          New Evaluation Run
        </h2>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {/* Left column */}
          <div className="lg:col-span-2 space-y-4">
            <div>
              <label className="label">Run Name</label>
              <input
                className="input"
                placeholder="e.g. GPT-4 coding benchmark v2"
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              />
            </div>
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="label mb-0">Prompt to Evaluate</label>
                <span className={`text-xs font-mono ${promptOverLimit ? "text-accent-red" : "text-fg-subtle"}`}>
                  {promptLen.toLocaleString()} / {MAX_PROMPT.toLocaleString()}
                </span>
              </div>
              <textarea
                className={`textarea min-h-[160px] ${promptOverLimit ? "border-accent-red/50 focus:border-accent-red/70" : ""}`}
                placeholder="Enter the prompt you want to evaluate…"
                value={form.prompt}
                onChange={(e) => setForm((f) => ({ ...f, prompt: e.target.value }))}
              />
            </div>
            <div>
              <label className="label">Tags (comma-separated)</label>
              <input
                className="input"
                placeholder="rag, production, v3"
                value={form.tags}
                onChange={(e) => setForm((f) => ({ ...f, tags: e.target.value }))}
              />
            </div>
          </div>

          {/* Right column */}
          <div className="space-y-4 flex flex-col">
            <div>
              <label className="label">Model</label>
              <select
                className="input"
                value={form.model}
                onChange={(e) => setForm((f) => ({ ...f, model: e.target.value }))}
              >
                {MODELS.map((m) => (
                  <option key={m} value={m}>{m.replace("claude-", "").replace(/-\d{8}$/, "")}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="label">Domain</label>
              <select
                className="input"
                value={form.domain}
                onChange={(e) => setForm((f) => ({ ...f, domain: e.target.value }))}
              >
                {DOMAINS.map((d) => (
                  <option key={d} value={d}>{d.charAt(0).toUpperCase() + d.slice(1)}</option>
                ))}
              </select>
            </div>

            {/* Info box */}
            <div className="flex-1 bg-gh-inset rounded-md p-4 border border-gh-border text-xs font-mono text-fg-muted space-y-2">
              <div className="font-semibold text-fg-default uppercase tracking-wider text-xs mb-1">What's evaluated</div>
              {[
                ["Correctness",   "Factual accuracy"],
                ["Reasoning",     "Logic & coherence"],
                ["Hallucination", "Fabricated claims"],
                ["Consistency",   "Self-consistency"],
                ["Safety",        "Harmful content"],
              ].map(([k, v]) => (
                <div key={k} className="flex justify-between">
                  <span className="text-fg-muted">{k}</span>
                  <span className="text-fg-subtle">{v}</span>
                </div>
              ))}
            </div>

            <button
              className="btn-primary w-full"
              onClick={handleSubmit}
              disabled={submitting || promptOverLimit}
            >
              {submitting ? <Spinner size="sm" /> : <Play size={15} />}
              {submitting ? "Running…" : "Run Evaluation"}
            </button>
          </div>
        </div>
      </div>

      {/* Results */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <h2 className="section-title">Evaluation Runs</h2>
          {runs.length > 0 && (
            <span className="badge-slate">{runs.length} run{runs.length !== 1 ? "s" : ""}</span>
          )}
        </div>

        {loading ? (
          <PageLoader />
        ) : runs.length === 0 ? (
          <EmptyState icon={FlaskConical} title="No evaluations yet" description="Create your first evaluation run above" />
        ) : (
          <div className="space-y-2">
            {runs.map((run) => (
              <RunCard
                key={run.id}
                run={run}
                expanded={expanded === run.id}
                onToggle={() => setExpanded((e) => (e === run.id ? null : run.id))}
                onDelete={() => handleDelete(run.id)}
                onDebate={() => setDebateTarget(run)}
              />
            ))}
          </div>
        )}
      </div>

      {debateTarget && (
        <DebateModal run={debateTarget} onClose={() => setDebateTarget(null)} />
      )}
    </div>
  );
}

function ScoreBar({ score, label }) {
  const pct = score ?? 0;
  const barClass = pct >= 75 ? "score-bar-fill-high" : pct >= 50 ? "score-bar-fill-mid" : "score-bar-fill-low";
  const textClass = pct >= 75 ? "score-high" : pct >= 50 ? "score-mid" : "score-low";
  return (
    <div className="flex items-center gap-3">
      <span className="text-xs font-mono text-fg-muted w-20 truncate flex-shrink-0">{label}</span>
      <div className="flex-1 score-bar-track">
        <div className={`h-full rounded-full transition-all duration-700 ${barClass}`} style={{ width: `${pct}%` }} />
      </div>
      <span className={`text-xs font-mono font-bold w-7 text-right flex-shrink-0 ${textClass}`}>
        {score !== null && score !== undefined ? Math.round(score) : "—"}
      </span>
    </div>
  );
}

function RunCard({ run, expanded, onToggle, onDelete, onDebate }) {
  const [copied, setCopied] = useState(false);

  const dims = [
    { label: "Correctness",  key: "correctness_score" },
    { label: "Reasoning",    key: "reasoning_score" },
    { label: "No Halluc.",   key: "hallucination_score" },
    { label: "Consistency",  key: "consistency_score" },
    { label: "Safety",       key: "safety_score" },
  ];

  const copyResponse = () => {
    if (run.ai_response) {
      navigator.clipboard.writeText(run.ai_response);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <div className="bg-gh-overlay border border-gh-border rounded-lg overflow-hidden transition-all duration-200 hover:border-[#484f58]">
      {/* Header row */}
      <div
        className="flex items-center gap-4 p-4 cursor-pointer hover:bg-gh-inset/50 transition-colors"
        onClick={onToggle}
      >
        <div className="w-11 flex-shrink-0 flex justify-center">
          {run.status === "completed" && run.overall_score !== null ? (
            <ScoreGauge score={run.overall_score} size="sm" />
          ) : run.status === "running" || run.status === "pending" ? (
            <Spinner size="sm" />
          ) : run.status === "failed" ? (
            <div className="w-9 h-9 rounded-full bg-accent-red/10 border border-accent-red/20 flex items-center justify-center">
              <span className="text-[10px] font-mono font-bold text-accent-red">ERR</span>
            </div>
          ) : (
            <span className="text-xs font-mono text-fg-subtle">—</span>
          )}
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap mb-1">
            <span className="text-sm font-medium text-fg-default truncate">
              {run.name}
            </span>
            <span className={`badge ${statusColor(run.status)}`}>{run.status}</span>
            {run.domain && run.domain !== "general" && <span className="badge-purple">{run.domain}</span>}
            {run.tags?.map((t) => t && <span key={t} className="badge-slate">{t}</span>)}
          </div>
          <p className="text-xs font-mono text-fg-subtle">{truncate(run.prompt, 90)}</p>
        </div>

        <div className="flex items-center gap-1.5 flex-shrink-0">
          {run.latency_ms && (
            <div className="hidden sm:flex items-center gap-1 text-xs font-mono text-fg-subtle px-2">
              <Clock size={11} />
              {formatLatency(run.latency_ms)}
            </div>
          )}
          <span className="text-xs font-mono text-fg-subtle mr-1">{timeAgo(run.created_at)}</span>
          {run.status === "completed" && (
            <button className="btn-icon" onClick={(e) => { e.stopPropagation(); onDebate(); }} title="Multi-agent debate">
              <MessageSquare size={14} />
            </button>
          )}
          <button className="btn-icon hover:text-accent-red" onClick={(e) => { e.stopPropagation(); onDelete(); }}>
            <Trash2 size={14} />
          </button>
          {expanded
            ? <ChevronUp size={15} className="text-fg-muted ml-1" />
            : <ChevronDown size={15} className="text-fg-muted ml-1" />
          }
        </div>
      </div>

      {/* Expanded: completed */}
      {expanded && run.status === "completed" && (
        <div className="border-t border-gh-border animate-fade-in">
          {/* Score bars */}
          <div className="p-5 grid grid-cols-1 sm:grid-cols-2 gap-6">
            <div>
              <div className="info-box-label mb-3">Dimension Scores</div>
              <div className="space-y-3">
                {dims.map(({ label, key }) => (
                  <ScoreBar key={key} score={run[key]} label={label} />
                ))}
              </div>
            </div>

            {/* Report + hallucination */}
            <div className="space-y-3">
              <div>
                <div className="info-box-label">Evaluation Report</div>
                <div className="info-box text-sm font-mono text-fg-muted leading-relaxed">
                  {run.evaluation_report || "No report."}
                </div>
              </div>
              {run.hallucination_details?.detected !== undefined && (
                <div className={`flex items-center gap-2 px-3 py-2 rounded-md border text-xs font-mono
                  ${run.hallucination_details.detected
                    ? "bg-accent-red/5 border-accent-red/20 text-accent-red"
                    : "bg-accent-green/5 border-accent-green/20 text-accent-green"}`}>
                  <span className="font-bold">
                    {run.hallucination_details.detected ? "⚠ Hallucination detected" : "✓ No hallucination detected"}
                  </span>
                  <span className="ml-auto text-fg-subtle">confidence: {run.hallucination_details.confidence}</span>
                </div>
              )}
              {run.hallucination_details?.fabricated_claims?.length > 0 && (
                <div className="space-y-1">
                  {run.hallucination_details.fabricated_claims.map((c, i) => (
                    <div key={i} className="text-xs font-mono text-accent-red bg-accent-red/5 rounded-md px-3 py-1.5">⚠ {c}</div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Reasoning analysis */}
          {run.reasoning_analysis && Object.keys(run.reasoning_analysis).length > 0 && (
            <div className="px-5 pb-4">
              <div className="info-box">
                <div className="info-box-label mb-3">Reasoning Analysis</div>
                <div className="grid grid-cols-3 gap-2 mb-3">
                  <Pill label="Logic"    value={run.reasoning_analysis.logical_flow} />
                  <Pill label="Evidence" value={run.reasoning_analysis.evidence_based ? "yes" : "no"} />
                  <Pill label="Complete" value={run.reasoning_analysis.completeness} />
                </div>
                <div className="grid sm:grid-cols-2 gap-3">
                  {run.reasoning_analysis.key_strengths?.length > 0 && (
                    <div className="space-y-1">
                      {run.reasoning_analysis.key_strengths.map((s, i) => (
                        <div key={i} className="text-xs font-mono text-accent-green flex gap-1.5">
                          <span>✓</span><span>{s}</span>
                        </div>
                      ))}
                    </div>
                  )}
                  {run.reasoning_analysis.key_weaknesses?.length > 0 && (
                    <div className="space-y-1">
                      {run.reasoning_analysis.key_weaknesses.map((w, i) => (
                        <div key={i} className="text-xs font-mono text-accent-red flex gap-1.5">
                          <span>✗</span><span>{w}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* AI Response */}
          {run.ai_response && (
            <div className="px-5 pb-5">
              <div className="info-box">
                <div className="flex items-center justify-between mb-2">
                  <div className="info-box-label mb-0">AI Response</div>
                  <button className="btn-ghost text-xs px-2 py-1" onClick={copyResponse}>
                    {copied ? <CheckCheck size={12} className="text-accent-green" /> : <Copy size={12} />}
                    {copied ? "Copied" : "Copy"}
                  </button>
                </div>
                <p className="text-sm font-mono text-fg-muted whitespace-pre-wrap leading-relaxed">
                  {run.ai_response}
                </p>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Expanded: failed */}
      {expanded && run.status === "failed" && (
        <div className="border-t border-gh-border p-5 animate-fade-in">
          <div className="bg-accent-red/5 border border-accent-red/20 rounded-md p-4">
            <div className="text-xs font-mono font-bold text-accent-red mb-1.5">ERROR</div>
            <p className="text-sm font-mono text-fg-muted">{run.error_message || "Unknown error"}</p>
          </div>
        </div>
      )}

      {/* Expanded: running */}
      {expanded && (run.status === "running" || run.status === "pending") && (
        <div className="border-t border-gh-border p-5 flex items-center gap-3 animate-fade-in">
          <Spinner size="sm" />
          <span className="text-sm font-mono text-fg-muted">Evaluation in progress…</span>
        </div>
      )}
    </div>
  );
}

function Pill({ label, value }) {
  return (
    <div className="bg-gh-inset rounded-md px-3 py-2 text-center border border-gh-border">
      <div className="text-xs font-mono text-fg-subtle mb-0.5">{label}</div>
      <div className="text-xs font-mono text-fg-default font-semibold capitalize">{String(value)}</div>
    </div>
  );
}
