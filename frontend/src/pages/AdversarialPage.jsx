import React, { useState, useEffect, useCallback } from "react";
import {
  Swords, Play, ChevronDown, ChevronUp, Trash2,
  ShieldCheck, ShieldX, Target, Zap,
} from "lucide-react";
import { adversarialApi } from "../utils/api.js";
import { timeAgo, truncate } from "../utils/helpers.js";
import EmptyState from "../components/EmptyState.jsx";
import Spinner, { PageLoader } from "../components/Spinner.jsx";
import { useToast } from "../components/Toast.jsx";

const DIFFICULTY_COLORS = {
  easy:   "badge-green",
  medium: "badge-amber",
  hard:   "badge-red",
};

const TYPE_META = {
  ambiguity_injection: { label: "Ambiguity",          color: "text-accent-amber",  bg: "bg-accent-amber/10  border-accent-amber/20" },
  constraint_conflict: { label: "Constraint Conflict", color: "text-accent-red",    bg: "bg-accent-red/10    border-accent-red/20" },
  edge_case:           { label: "Edge Case",           color: "text-accent-blue",   bg: "bg-accent-blue/10   border-accent-blue/20" },
  temporal_complexity: { label: "Temporal",            color: "text-accent-purple", bg: "bg-accent-purple/10 border-accent-purple/20" },
  negation_trap:       { label: "Negation Trap",       color: "text-accent-red",    bg: "bg-accent-red/10    border-accent-red/20" },
  context_overload:    { label: "Context Overload",    color: "text-accent-amber",  bg: "bg-accent-amber/10  border-accent-amber/20" },
};

function TypeBadge({ type }) {
  const meta = TYPE_META[type] || { label: type, color: "text-fg-muted", bg: "bg-gh-muted border-gh-border" };
  return (
    <span className={`badge border text-xs ${meta.bg} ${meta.color}`}>{meta.label}</span>
  );
}

export default function AdversarialPage() {
  const { addToast } = useToast();
  const [tests, setTests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [expanded, setExpanded] = useState(null);
  const [form, setForm] = useState({ prompt: "", num_variants: 6 });

  const loadTests = useCallback(async () => {
    try {
      const data = await adversarialApi.list();
      setTests(data);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadTests();
    const interval = setInterval(() => {
      setTests((prev) => {
        if (prev.some((t) => t.total_variants === 0 && !t.failure_patterns?.some((p) => p.startsWith("Error")))) {
          loadTests();
        }
        return prev;
      });
    }, 4000);
    return () => clearInterval(interval);
  }, [loadTests]);

  const handleSubmit = async () => {
    if (!form.prompt.trim()) { addToast("Prompt is required", "error"); return; }
    setSubmitting(true);
    try {
      await adversarialApi.create({ prompt: form.prompt, num_variants: parseInt(form.num_variants) || 6 });
      addToast("Adversarial test started!", "success");
      setForm({ prompt: "", num_variants: 6 });
      await loadTests();
    } catch (e) {
      addToast(`Error: ${e.message}`, "error");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id) => {
    try {
      await adversarialApi.delete(id);
      setTests((prev) => prev.filter((t) => t.id !== id));
      addToast("Deleted", "success");
    } catch (e) {
      addToast(`Error: ${e.message}`, "error");
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div>
        <h1 className="page-title text-accent-purple">Adversarial Testing</h1>
        <p className="text-sm text-fg-muted mt-1">
          Auto-generate edge cases, constraint conflicts & adversarial variants to stress-test reasoning
        </p>
      </div>

      {/* Attack type legend */}
      <div className="card py-4">
        <div className="text-xs font-mono font-semibold text-fg-subtle uppercase tracking-wider mb-3">Attack Types</div>
        <div className="flex flex-wrap gap-2">
          {Object.entries(TYPE_META).map(([key, meta]) => (
            <span key={key} className={`badge border ${meta.bg} ${meta.color}`}>{meta.label}</span>
          ))}
        </div>
      </div>

      {/* Form */}
      <div className="card">
        <h2 className="section-title mb-5 flex items-center gap-2">
          <Target size={15} className="text-accent-purple" />
          Generate Adversarial Variants
        </h2>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <div className="lg:col-span-2">
            <label className="label">Original Prompt</label>
            <textarea
              className="textarea min-h-[120px]"
              placeholder='e.g. "Book a meeting for next Thursday unless it is a holiday"'
              value={form.prompt}
              onChange={(e) => setForm((f) => ({ ...f, prompt: e.target.value }))}
            />
          </div>
          <div className="flex flex-col gap-4">
            <div>
              <label className="label">Variants to Generate</label>
              <select
                className="input"
                value={form.num_variants}
                onChange={(e) => setForm((f) => ({ ...f, num_variants: e.target.value }))}
              >
                {[3, 4, 5, 6, 8, 10].map((n) => (
                  <option key={n} value={n}>{n} variants</option>
                ))}
              </select>
            </div>
            <div className="flex-1 bg-gh-inset rounded-md p-4 border border-gh-border text-xs font-mono text-fg-muted space-y-1.5">
              <div className="font-semibold text-fg-default uppercase tracking-wider text-xs mb-2">How it works</div>
              <div>1. AI generates N adversarial prompts</div>
              <div>2. Each is tested against the model</div>
              <div>3. Robustness score is calculated</div>
              <div>4. Failure patterns are identified</div>
            </div>
            <button
              className="btn-primary w-full"
              onClick={handleSubmit}
              disabled={submitting}
            >
              {submitting ? <Spinner size="sm" /> : <Play size={15} />}
              {submitting ? "Generating…" : "Generate & Test"}
            </button>
          </div>
        </div>
      </div>

      {/* Results */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <h2 className="section-title">Test Results</h2>
          {tests.length > 0 && <span className="badge-slate">{tests.length} test{tests.length !== 1 ? "s" : ""}</span>}
        </div>
        {loading ? (
          <PageLoader />
        ) : tests.length === 0 ? (
          <EmptyState icon={Swords} title="No adversarial tests yet" description="Generate your first adversarial test above" />
        ) : (
          <div className="space-y-2">
            {tests.map((test) => (
              <TestCard
                key={test.id}
                test={test}
                expanded={expanded === test.id}
                onToggle={() => setExpanded((e) => (e === test.id ? null : test.id))}
                onDelete={() => handleDelete(test.id)}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function RobustnessRing({ score, passed, total }) {
  const pct = score ?? 0;
  const r = 24;
  const circ = 2 * Math.PI * r;
  const offset = circ - (pct / 100) * circ;
  const color = pct >= 75 ? "#3fb950" : pct >= 50 ? "#d29922" : "#f85149";

  return (
    <div className="flex flex-col items-center gap-1 flex-shrink-0">
      <div className="relative w-14 h-14">
        <svg width={56} height={56} viewBox="0 0 56 56">
          <circle cx={28} cy={28} r={r} fill="none" stroke="#30363d" strokeWidth={4} />
          <circle cx={28} cy={28} r={r} fill="none" stroke={color} strokeWidth={4}
            strokeLinecap="round" strokeDasharray={circ} strokeDashoffset={offset}
            transform="rotate(-90 28 28)"
            style={{ transition: "stroke-dashoffset 0.8s ease-out" }} />
        </svg>
        <div className="absolute inset-0 flex items-center justify-center">
          <span className="text-xs font-mono font-bold" style={{ color }}>{Math.round(pct)}</span>
        </div>
      </div>
      {total > 0 && (
        <div className="text-xs font-mono text-fg-subtle">{passed}/{total}</div>
      )}
    </div>
  );
}

function TestCard({ test, expanded, onToggle, onDelete }) {
  const isComplete = test.total_variants > 0;
  const isRunning = !isComplete && !test.failure_patterns?.some((p) => p.startsWith("Error"));
  const score = test.robustness_score;

  return (
    <div className="bg-gh-overlay border border-gh-border rounded-lg overflow-hidden hover:border-[#484f58] transition-all duration-200">
      <div className="flex items-center gap-4 p-4 cursor-pointer hover:bg-gh-inset/50 transition-colors" onClick={onToggle}>
        <div className="flex-shrink-0">
          {isComplete && score !== null
            ? <RobustnessRing score={score} passed={test.passed_variants} total={test.total_variants} />
            : isRunning
            ? <div className="w-14 h-14 flex items-center justify-center"><Spinner size="sm" /></div>
            : <div className="w-14 h-14 flex items-center justify-center">
                <span className="text-xs font-mono text-accent-red font-bold">ERR</span>
              </div>
          }
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap mb-1.5">
            {isRunning && <span className="badge-blue">running</span>}
            {isComplete && (
              <span className={score >= 75 ? "badge-green" : score >= 50 ? "badge-amber" : "badge-red"}>
                {test.passed_variants}/{test.total_variants} passed
              </span>
            )}
            {isComplete && test.failure_patterns?.map((p) => (
              <TypeBadge key={p} type={p} />
            ))}
          </div>
          <p className="text-xs font-mono text-fg-muted">{truncate(test.original_prompt, 100)}</p>
        </div>

        <div className="flex items-center gap-1.5 flex-shrink-0">
          <span className="text-xs font-mono text-fg-subtle mr-1">{timeAgo(test.created_at)}</span>
          <button className="btn-icon hover:text-accent-red" onClick={(e) => { e.stopPropagation(); onDelete(); }}>
            <Trash2 size={14} />
          </button>
          {expanded ? <ChevronUp size={15} className="text-fg-muted" /> : <ChevronDown size={15} className="text-fg-muted" />}
        </div>
      </div>

      {expanded && isComplete && (
        <div className="border-t border-gh-border p-5 space-y-3 animate-fade-in">
          <div className="text-xs font-mono font-semibold text-fg-subtle uppercase tracking-wider">
            Variant Results — {test.test_results?.length ?? 0} tested
          </div>
          <div className="space-y-2">
            {test.test_results?.map((r, i) => (
              <div key={i} className={`rounded-md p-4 border ${r.passed
                ? "bg-accent-green/5 border-accent-green/15"
                : "bg-gh-inset border-gh-border"}`}>
                <div className="flex items-start justify-between gap-3 mb-2">
                  <div className="flex items-center gap-2 flex-wrap">
                    {r.passed
                      ? <ShieldCheck size={14} className="text-accent-green flex-shrink-0" />
                      : <ShieldX size={14} className="text-accent-red flex-shrink-0" />
                    }
                    <span className={`badge ${DIFFICULTY_COLORS[r.difficulty] || "badge-slate"}`}>
                      {r.difficulty}
                    </span>
                    <TypeBadge type={r.type} />
                  </div>
                  <div className="flex items-center gap-1 flex-shrink-0">
                    <Zap size={11} className="text-fg-subtle" />
                    <span className={`text-sm font-mono font-bold ${r.score >= 75 ? "score-high" : r.score >= 50 ? "score-mid" : "score-low"}`}>
                      {r.score}
                    </span>
                    <span className="text-xs font-mono text-fg-subtle">/100</span>
                  </div>
                </div>
                <p className="text-xs font-mono text-fg-muted mb-1.5 leading-relaxed">{r.prompt}</p>
                {r.reason && (
                  <p className="text-xs font-mono text-fg-subtle italic border-t border-gh-border pt-1.5 mt-1.5">
                    {r.reason}
                  </p>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
