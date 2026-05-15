import React, { useState } from "react";
import { X, Users, Loader2, ArrowRight, CheckCircle } from "lucide-react";
import { evaluationsApi } from "../utils/api.js";
import { useToast } from "./Toast.jsx";

const AGENTS = [
  { key: "evaluator", label: "Evaluator",  scoreKey: "quality_score",   role: "Objective quality assessment", bg: "bg-accent-blue/8   border-accent-blue/20",   text: "text-accent-blue",   dot: "bg-accent-blue" },
  { key: "critic",    label: "Critic",     scoreKey: "critical_score",  role: "Challenge & counter-analysis", bg: "bg-accent-amber/8  border-accent-amber/20",  text: "text-accent-amber",  dot: "bg-accent-amber" },
  { key: "verifier",  label: "Verifier",   scoreKey: "final_score",     role: "Synthesis & final verdict",    bg: "bg-accent-green/8  border-accent-green/20",  text: "text-accent-green",  dot: "bg-accent-green" },
];

export default function DebateModal({ run, onClose }) {
  const { addToast } = useToast();
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [activeStep, setActiveStep] = useState(-1);

  const runDebate = async () => {
    setLoading(true);
    setActiveStep(0);
    try {
      const data = await evaluationsApi.debate(run.id);
      setResult(data);
      setActiveStep(3);
    } catch (e) {
      addToast(`Debate failed: ${e.message}`, "error");
      setActiveStep(-1);
    } finally {
      setLoading(false);
    }
  };

  const actionMeta = {
    use:    { cls: "badge-green",  label: "Use" },
    revise: { cls: "badge-amber",  label: "Revise" },
    reject: { cls: "badge-red",    label: "Reject" },
  };

  return (
    <div
      className="fixed inset-0 bg-black/75 backdrop-blur-sm z-[100] flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-gh-overlay border border-gh-border rounded-lg w-full max-w-2xl max-h-[90vh] overflow-y-auto animate-fade-in"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gh-border">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-md bg-gh-inset border border-gh-border flex items-center justify-center">
              <Users size={15} className="text-accent-purple" />
            </div>
            <div>
              <h2 className="font-semibold text-fg-default text-sm">Multi-Agent Debate</h2>
              <p className="text-xs font-mono text-fg-subtle">3 AI agents deliberate on response quality</p>
            </div>
          </div>
          <button onClick={onClose} className="btn-icon">
            <X size={16} />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {/* Prompt preview */}
          <div className="info-box">
            <div className="info-box-label">Evaluating Prompt</div>
            <p className="text-sm font-mono text-fg-muted leading-relaxed">
              {run.prompt?.length > 200 ? run.prompt.slice(0, 200) + "…" : run.prompt}
            </p>
          </div>

          {/* Agent flow diagram */}
          <div className="flex items-center gap-2 justify-center flex-wrap">
            {AGENTS.map((agent, i) => (
              <React.Fragment key={agent.key}>
                <div className={`flex items-center gap-2 px-3 py-2 rounded-xl border text-xs font-mono transition-all duration-300 ${
                  result ? `${agent.bg} ${agent.text}` : "bg-gh-inset border-gh-border text-fg-subtle"
                }`}>
                  <span className={`w-2 h-2 rounded-full flex-shrink-0 ${result ? agent.dot : "bg-gh-border"}`} />
                  <span className="font-semibold">{agent.label}</span>
                  {result && result[agent.key]?.[agent.scoreKey] !== undefined && (
                    <span className="ml-1 font-bold">{result[agent.key][agent.scoreKey]}</span>
                  )}
                </div>
                {i < AGENTS.length - 1 && (
                  <ArrowRight size={13} className="text-fg-subtle flex-shrink-0" />
                )}
              </React.Fragment>
            ))}
          </div>

          {/* Start button */}
          {!result && !loading && (
            <div className="text-center py-4">
              <p className="text-sm font-mono text-fg-muted mb-5">
                Three AI agents will evaluate, challenge, and verify this response.
              </p>
              <button className="btn-primary px-8" onClick={runDebate}>
                <Users size={15} />
                Start Debate
              </button>
            </div>
          )}

          {/* Loading state */}
          {loading && (
            <div className="flex flex-col items-center py-8 gap-3">
              <Loader2 size={28} className="text-accent-purple animate-spin" />
              <span className="text-sm font-mono text-fg-muted">
                Agents deliberating
                <span className="animate-pulse">…</span>
              </span>
              <div className="flex gap-2 mt-2">
                {AGENTS.map((agent, i) => (
                  <div key={agent.key} className={`h-1 rounded-full transition-all duration-500 ${agent.dot}`}
                       style={{ width: activeStep > i ? "48px" : "16px", opacity: activeStep >= i ? 1 : 0.3 }} />
                ))}
              </div>
            </div>
          )}

          {/* Results */}
          {result && (
            <div className="space-y-3 animate-fade-in">
              {AGENTS.map((agent) => (
                <AgentPanel key={agent.key} agent={agent} data={result[agent.key]} />
              ))}

              {/* Final verdict */}
              <div className="bg-gh-inset border border-accent-purple/25 rounded-lg p-5">
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <CheckCircle size={15} className="text-accent-purple" />
                    <span className="text-xs font-mono font-bold text-accent-purple uppercase tracking-widest">
                      Final Verdict
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={`badge ${actionMeta[result.recommended_action]?.cls || "badge-slate"} text-sm px-3 py-1`}>
                      {actionMeta[result.recommended_action]?.label || result.recommended_action}
                    </span>
                    <span className="text-xl font-mono font-bold text-fg-default">{result.final_score}</span>
                    <span className="text-sm font-mono text-fg-subtle">/100</span>
                  </div>
                </div>
                <p className="text-sm font-mono text-fg-muted leading-relaxed">{result.final_verdict}</p>
                {result.consensus_reached !== undefined && (
                  <div className={`mt-3 text-xs font-mono ${result.consensus_reached ? "text-accent-green" : "text-accent-amber"}`}>
                    {result.consensus_reached ? "✓ Consensus reached" : "⚡ Agents disagreed — majority verdict"}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function AgentPanel({ agent, data }) {
  const verdict = data?.verdict || data?.final_verdict;
  const score = data?.[agent.scoreKey];
  const agrees = data?.agrees_with_evaluator;

  return (
    <div className={`border rounded-lg p-4 ${agent.bg}`}>
      <div className="flex items-start justify-between mb-3">
        <div>
          <div className={`text-xs font-mono font-bold uppercase tracking-widest ${agent.text}`}>
            {agent.label}
          </div>
          <div className="text-xs font-mono text-fg-subtle mt-0.5">{agent.role}</div>
        </div>
        <div className="flex items-center gap-2">
          {agrees !== undefined && (
            <span className={`badge ${agrees ? "badge-green" : "badge-red"} text-xs`}>
              {agrees ? "Agrees" : "Challenges"}
            </span>
          )}
          {score !== undefined && (
            <div className="text-right">
              <span className={`text-lg font-mono font-bold ${agent.text}`}>{score}</span>
              <span className="text-xs font-mono text-fg-subtle">/100</span>
            </div>
          )}
        </div>
      </div>
      {verdict && (
        <p className="text-xs font-mono text-fg-muted leading-relaxed">{verdict}</p>
      )}
      {/* Strengths / Concerns / Challenges */}
      {(data?.strengths?.length > 0 || data?.concerns?.length > 0 || data?.challenges?.length > 0) && (
        <div className="grid grid-cols-2 gap-2 mt-3">
          {(data.strengths || data.challenges)?.slice(0, 2).map((s, i) => (
            <div key={i} className="text-xs font-mono text-accent-green bg-accent-green/5 rounded-lg px-2.5 py-1.5">
              ✓ {s}
            </div>
          ))}
          {data.concerns?.slice(0, 2).map((c, i) => (
            <div key={i} className="text-xs font-mono text-accent-amber bg-accent-amber/5 rounded-lg px-2.5 py-1.5">
              ⚡ {c}
            </div>
          ))}
          {data.missed_issues?.slice(0, 2).map((m, i) => (
            <div key={i} className="text-xs font-mono text-accent-red bg-accent-red/5 rounded-lg px-2.5 py-1.5">
              ✗ {m}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
