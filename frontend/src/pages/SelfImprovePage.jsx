import React, { useState, useEffect, useCallback } from "react";
import {
  Sparkles, Play, ChevronDown, ChevronUp, Copy, CheckCheck,
  ArrowUp, Trophy, ArrowRight,
} from "lucide-react";
import { regressionApi } from "../utils/api.js";
import { timeAgo, formatScore } from "../utils/helpers.js";
import EmptyState from "../components/EmptyState.jsx";
import Spinner, { PageLoader } from "../components/Spinner.jsx";
import { useToast } from "../components/Toast.jsx";

const STEPS = [
  { n: 1, label: "Input prompt",        color: "text-accent-blue",   bg: "bg-accent-blue/15" },
  { n: 2, label: "Generate N variants", color: "text-accent-purple", bg: "bg-accent-purple/15" },
  { n: 3, label: "Evaluate each",       color: "text-accent-amber",  bg: "bg-accent-amber/15" },
  { n: 4, label: "Select best",         color: "text-accent-green",  bg: "bg-accent-green/15" },
];

export default function SelfImprovePage() {
  const { addToast } = useToast();
  const [runs, setRuns] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [expanded, setExpanded] = useState(null);
  const [form, setForm] = useState({ prompt: "", original_score: "", num_variants: 4 });

  const loadRuns = useCallback(async () => {
    try {
      const data = await regressionApi.listImprovements();
      setRuns(data);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadRuns();
    const interval = setInterval(() => {
      setRuns((prev) => {
        if (prev.some((r) => !r.best_prompt && (!r.improved_variants || r.improved_variants.length === 0))) {
          loadRuns();
        }
        return prev;
      });
    }, 4000);
    return () => clearInterval(interval);
  }, [loadRuns]);

  const handleSubmit = async () => {
    if (!form.prompt.trim()) { addToast("Prompt is required", "error"); return; }
    setSubmitting(true);
    try {
      await regressionApi.selfImprove({
        prompt: form.prompt,
        original_score: form.original_score ? parseFloat(form.original_score) : null,
        num_variants: parseInt(form.num_variants) || 4,
      });
      addToast("Self-improvement loop started!", "success");
      setForm({ prompt: "", original_score: "", num_variants: 4 });
      await loadRuns();
    } catch (e) {
      addToast(`Error: ${e.message}`, "error");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div>
        <h1 className="page-title text-fg-default">Self-Improvement Loop</h1>
        <p className="text-sm text-fg-muted mt-1">
          AI automatically rewrites weak prompts, tests variants, and selects the best performer
        </p>
      </div>

      {/* How it works */}
      <div className="card py-4 px-5">
        <div className="text-xs font-mono font-semibold text-fg-subtle uppercase tracking-wider mb-3">How It Works</div>
        <div className="flex items-center gap-2 flex-wrap">
          {STEPS.map((step, i) => (
            <React.Fragment key={step.n}>
              <div className="flex items-center gap-2 bg-gh-inset border border-gh-border rounded-md px-3 py-2">
                <span className={`w-5 h-5 rounded-full ${step.bg} ${step.color} text-xs flex items-center justify-center font-bold flex-shrink-0`}>
                  {step.n}
                </span>
                <span className="text-xs font-mono text-fg-muted">{step.label}</span>
              </div>
              {i < STEPS.length - 1 && <ArrowRight size={13} className="text-fg-subtle flex-shrink-0" />}
            </React.Fragment>
          ))}
        </div>
      </div>

      {/* Form */}
      <div className="card">
        <h2 className="section-title mb-5 flex items-center gap-2">
          <Sparkles size={15} className="text-accent-green" />
          Start Improvement Loop
        </h2>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <div className="lg:col-span-2">
            <label className="label">Prompt to Improve</label>
            <textarea
              className="textarea min-h-[140px]"
              placeholder="Paste the underperforming prompt here…"
              value={form.prompt}
              onChange={(e) => setForm((f) => ({ ...f, prompt: e.target.value }))}
            />
          </div>
          <div className="flex flex-col gap-4">
            <div>
              <label className="label">Known Score (optional)</label>
              <input
                className="input"
                type="number" min="0" max="100"
                placeholder="e.g. 42"
                value={form.original_score}
                onChange={(e) => setForm((f) => ({ ...f, original_score: e.target.value }))}
              />
              <p className="text-xs font-mono text-fg-subtle mt-1.5">Leave blank to auto-measure</p>
            </div>
            <div>
              <label className="label">Variants to Generate</label>
              <select
                className="input"
                value={form.num_variants}
                onChange={(e) => setForm((f) => ({ ...f, num_variants: e.target.value }))}
              >
                {[2, 3, 4, 5, 6].map((n) => (
                  <option key={n} value={n}>{n} variants</option>
                ))}
              </select>
            </div>
            <button className="btn-primary w-full mt-auto" onClick={handleSubmit} disabled={submitting}>
              {submitting ? <Spinner size="sm" /> : <Play size={15} />}
              {submitting ? "Running loop…" : "Start Self-Improvement"}
            </button>
          </div>
        </div>
      </div>

      {/* Results */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <h2 className="section-title">Improvement Runs</h2>
          {runs.length > 0 && <span className="badge-slate">{runs.length}</span>}
        </div>
        {loading ? (
          <PageLoader />
        ) : runs.length === 0 ? (
          <EmptyState icon={Sparkles} title="No improvement runs yet" description="Start your first self-improvement loop above" />
        ) : (
          <div className="space-y-2">
            {runs.map((run) => (
              <ImprovementCard
                key={run.id}
                run={run}
                expanded={expanded === run.id}
                onToggle={() => setExpanded((e) => (e === run.id ? null : run.id))}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function DeltaBadge({ delta }) {
  if (delta === null || delta === undefined) return <span className="text-xs font-mono text-fg-subtle">—</span>;
  const up = delta > 0;
  const neutral = Math.abs(delta) < 0.5;
  return (
    <div className={`flex flex-col items-center ${neutral ? "text-fg-muted" : up ? "text-accent-green" : "text-accent-red"}`}>
      <div className="flex items-center gap-0.5 text-lg font-mono font-bold">
        {!neutral && (up ? <ArrowUp size={14} /> : <ArrowUp size={14} className="rotate-180" />)}
        {Math.abs(delta).toFixed(1)}
      </div>
      <div className="text-xs font-mono text-fg-subtle">delta</div>
    </div>
  );
}

function ImprovementCard({ run, expanded, onToggle }) {
  const { addToast } = useToast();
  const [copied, setCopied] = useState(false);
  const isRunning = !run.best_prompt && (!run.improved_variants || run.improved_variants.length === 0);
  const hasError = run.improved_variants?.some((v) => v.error);
  const delta = run.improvement_delta;

  const copyBest = (e) => {
    e.stopPropagation();
    if (run.best_prompt) {
      navigator.clipboard.writeText(run.best_prompt);
      setCopied(true);
      addToast("Best prompt copied!", "success");
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <div className="bg-gh-overlay border border-gh-border rounded-lg overflow-hidden hover:border-[#484f58] transition-all">
      <div className="flex items-center gap-4 p-4 cursor-pointer hover:bg-gh-inset/50 transition-colors" onClick={onToggle}>
        {/* Delta */}
        <div className="w-16 flex-shrink-0 text-center">
          {isRunning ? <Spinner size="sm" /> : <DeltaBadge delta={delta} />}
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap mb-1">
            {isRunning && <span className="badge-blue">running</span>}
            {!isRunning && run.best_score !== null && run.best_score !== undefined && (
              <span className="badge-green">best: {formatScore(run.best_score)}/100</span>
            )}
            {run.original_score && (
              <span className="badge-slate">was: {formatScore(run.original_score)}/100</span>
            )}
            {hasError && <span className="badge-red">error</span>}
          </div>
          <p className="text-xs font-mono text-fg-muted truncate">{run.original_prompt?.slice(0, 100)}</p>
        </div>

        <div className="flex items-center gap-2 flex-shrink-0">
          {!isRunning && run.best_prompt && (
            <button className="btn-ghost text-xs px-2 py-1.5 flex-shrink-0" onClick={copyBest}>
              {copied ? <CheckCheck size={12} className="text-accent-green" /> : <Copy size={12} />}
              {copied ? "Copied" : "Copy best"}
            </button>
          )}
          <span className="text-xs font-mono text-fg-subtle">{timeAgo(run.created_at)}</span>
          {expanded ? <ChevronUp size={15} className="text-fg-muted" /> : <ChevronDown size={15} className="text-fg-muted" />}
        </div>
      </div>

      {expanded && !isRunning && (
        <div className="border-t border-gh-border p-5 space-y-4 animate-fade-in">
          {/* Original → Best comparison */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="info-box">
              <div className="info-box-label">Original Prompt</div>
              <p className="text-sm font-mono text-fg-muted leading-relaxed">{run.original_prompt}</p>
            </div>
            {run.best_prompt && run.best_prompt !== run.original_prompt && (
              <div className="bg-accent-green/5 border border-accent-green/20 rounded-md p-4">
                <div className="flex items-center gap-2 mb-2">
                  <Trophy size={13} className="text-accent-green" />
                  <div className="info-box-label mb-0 text-accent-green">Best Prompt</div>
                  <span className="badge-green ml-auto">{formatScore(run.best_score)}/100</span>
                </div>
                <p className="text-sm font-mono text-fg-muted leading-relaxed">{run.best_prompt}</p>
              </div>
            )}
          </div>

          {/* All variants ranked */}
          {run.improved_variants?.filter((v) => !v.error).length > 0 && (
            <div>
              <div className="info-box-label mb-3">All Variants — Ranked by Score</div>
              <div className="space-y-2">
                {[...run.improved_variants]
                  .filter((v) => !v.error)
                  .sort((a, b) => (b.score ?? 0) - (a.score ?? 0))
                  .map((v, i) => (
                    <VariantCard key={i} variant={v} rank={i + 1} isBest={v.prompt === run.best_prompt} />
                  ))}
              </div>
            </div>
          )}
        </div>
      )}

      {expanded && isRunning && (
        <div className="border-t border-gh-border p-5 flex items-center gap-3 animate-fade-in">
          <Spinner size="sm" />
          <span className="text-sm font-mono text-fg-muted">Generating and evaluating variants…</span>
        </div>
      )}
    </div>
  );
}

function VariantCard({ variant, rank, isBest }) {
  const { addToast } = useToast();
  const score = variant.score ?? 0;
  const scoreClass = score >= 75 ? "score-high" : score >= 50 ? "score-mid" : "score-low";
  const barClass = score >= 75 ? "score-bar-fill-high" : score >= 50 ? "score-bar-fill-mid" : "score-bar-fill-low";

  return (
    <div className={`rounded-md p-4 border ${isBest ? "bg-accent-green/5 border-accent-green/20" : "bg-gh-inset border-gh-border"}`}>
      <div className="flex items-start justify-between gap-3 mb-3">
        <div className="flex items-center gap-2">
          <span className="text-xs font-mono text-fg-subtle bg-gh-muted px-1.5 py-0.5 rounded">#{rank}</span>
          {isBest && <Trophy size={12} className="text-accent-green" />}
          <span className={`text-sm font-mono font-bold ${scoreClass}`}>{formatScore(score)}/100</span>
        </div>
        <button
          className="btn-ghost text-xs px-2 py-1"
          onClick={() => { navigator.clipboard.writeText(variant.prompt); addToast("Copied!", "success"); }}
        >
          <Copy size={11} />
        </button>
      </div>
      <div className="score-bar-track mb-3">
        <div className={`h-full rounded-full ${barClass}`} style={{ width: `${score}%`, transition: "width 0.6s ease" }} />
      </div>
      <p className="text-xs font-mono text-fg-muted mb-2 leading-relaxed">{variant.prompt}</p>
      {variant.changes_made && (
        <p className="text-xs font-mono text-fg-subtle italic border-t border-gh-border pt-2">
          ↳ {variant.changes_made}
        </p>
      )}
    </div>
  );
}
