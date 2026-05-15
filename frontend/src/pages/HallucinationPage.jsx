import React, { useState } from "react";
import {
  AlertTriangle, Search, CheckCircle, XCircle, AlertCircle, Shield, ShieldAlert,
} from "lucide-react";
import { hallucinationApi } from "../utils/api.js";
import Spinner from "../components/Spinner.jsx";
import { useToast } from "../components/Toast.jsx";

function ScoreMeter({ label, score, invert = false }) {
  const display = invert ? 100 - score : score;
  const barClass = display >= 75 ? "score-bar-fill-high" : display >= 50 ? "score-bar-fill-mid" : "score-bar-fill-low";
  const textClass = display >= 75 ? "score-high" : display >= 50 ? "score-mid" : "score-low";
  return (
    <div>
      <div className="flex justify-between items-center mb-1.5">
        <span className="text-xs font-mono text-fg-muted">{label}</span>
        <span className={`text-sm font-mono font-bold ${textClass}`}>{score}/100</span>
      </div>
      <div className="score-bar-track">
        <div className={`h-full rounded-full transition-all duration-700 ${barClass}`} style={{ width: `${display}%` }} />
      </div>
    </div>
  );
}

export default function HallucinationPage() {
  const { addToast } = useToast();
  const [form, setForm] = useState({ prompt: "", response_text: "" });
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);

  const handleDetect = async () => {
    if (!form.prompt.trim() || !form.response_text.trim()) {
      addToast("Both prompt and response are required", "error");
      return;
    }
    setLoading(true);
    setResult(null);
    try {
      const data = await hallucinationApi.detect(form);
      setResult(data);
    } catch (e) {
      addToast(`Error: ${e.message}`, "error");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div>
        <h1 className="page-title text-accent-amber">
          Hallucination Detector
        </h1>
        <p className="text-sm text-fg-muted mt-1">
          Cross-check AI responses for fabricated facts, unsupported claims, and false information
        </p>
      </div>

      {/* Input */}
      <div className="card">
        <h2 className="section-title mb-5 flex items-center gap-2">
          <AlertTriangle size={15} className="text-accent-amber" />
          Analyze Response
        </h2>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div>
            <label className="label">Original Prompt</label>
            <textarea
              className="textarea min-h-[140px]"
              placeholder="What question was the AI answering?"
              value={form.prompt}
              onChange={(e) => setForm((f) => ({ ...f, prompt: e.target.value }))}
            />
          </div>
          <div>
            <label className="label">AI Response to Analyze</label>
            <textarea
              className="textarea min-h-[140px]"
              placeholder="Paste the AI response you want to fact-check…"
              value={form.response_text}
              onChange={(e) => setForm((f) => ({ ...f, response_text: e.target.value }))}
            />
          </div>
        </div>
        <div className="mt-4">
          <button className="btn-primary" onClick={handleDetect} disabled={loading}>
            {loading ? <Spinner size="sm" /> : <Search size={15} />}
            {loading ? "Analyzing…" : "Detect Hallucinations"}
          </button>
        </div>
      </div>

      {/* Result */}
      {result && (
        <div className="space-y-4 animate-slide-up">
          {/* Summary banner */}
          <div className={`rounded-lg border p-5 flex items-start gap-5 ${
            result.hallucination_detected
              ? "bg-accent-red/5 border-accent-red/20"
              : "bg-accent-green/5 border-accent-green/20"
          }`}>
            <div className={`w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0 ${
              result.hallucination_detected ? "bg-accent-red/15" : "bg-accent-green/15"
            }`}>
              {result.hallucination_detected
                ? <ShieldAlert size={18} className="text-accent-red" />
                : <Shield size={18} className="text-accent-green" />
              }
            </div>
            <div className="flex-1">
              <h2 className="text-base font-semibold mb-1"
                style={{ color: result.hallucination_detected ? "#f85149" : "#3fb950" }}>
                {result.hallucination_detected ? "Hallucination Detected" : "No Hallucination Found"}
              </h2>
              <p className="text-sm font-mono text-fg-muted leading-relaxed mb-4">
                {result.overall_assessment}
              </p>
              <div className="grid grid-cols-2 gap-4 max-w-sm">
                <ScoreMeter label="Confidence" score={result.confidence_score} />
                <ScoreMeter label="Reliability" score={result.reliability_score} />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Fabricated claims */}
            {result.fabricated_claims?.length > 0 && (
              <div className="card border-accent-red/20">
                <h3 className="section-title mb-4 text-accent-red flex items-center gap-2">
                  <XCircle size={15} />
                  Fabricated Claims
                  <span className="badge-red ml-auto">{result.fabricated_claims.length}</span>
                </h3>
                <div className="space-y-3">
                  {result.fabricated_claims.map((claim, i) => (
                    <div key={i} className="bg-accent-red/5 border border-accent-red/15 rounded-md p-3.5">
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-xs font-mono font-bold text-accent-red">CLAIM #{i+1}</span>
                        {claim.severity && (
                          <span className={`badge ${claim.severity === "high" ? "badge-red" : claim.severity === "medium" ? "badge-amber" : "badge-slate"}`}>
                            {claim.severity}
                          </span>
                        )}
                      </div>
                      <p className="text-sm font-mono text-fg-muted mb-1.5">{claim.claim || claim}</p>
                      {claim.issue && (
                        <p className="text-xs font-mono text-fg-subtle italic border-t border-accent-red/10 pt-1.5">
                          {claim.issue}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Verified facts */}
            {result.verified_facts?.length > 0 && (
              <div className="card border-accent-green/20">
                <h3 className="section-title mb-4 text-accent-green flex items-center gap-2">
                  <CheckCircle size={15} />
                  Verified Facts
                  <span className="badge-green ml-auto">{result.verified_facts.length}</span>
                </h3>
                <div className="space-y-2">
                  {result.verified_facts.map((f, i) => (
                    <div key={i} className="flex items-start gap-2.5 bg-accent-green/5 border border-accent-green/15 rounded-md p-3">
                      <CheckCircle size={13} className="text-accent-green mt-0.5 flex-shrink-0" />
                      <p className="text-xs font-mono text-fg-muted">{f}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Unsupported statements */}
          {result.unsupported_statements?.length > 0 && (
            <div className="card border-accent-amber/20">
              <h3 className="section-title mb-4 text-accent-amber flex items-center gap-2">
                <AlertCircle size={15} />
                Unsupported Statements
                <span className="badge-amber ml-auto">{result.unsupported_statements.length}</span>
              </h3>
              <div className="space-y-2">
                {result.unsupported_statements.map((s, i) => (
                  <div key={i} className="flex items-start gap-2.5 bg-gh-inset rounded-md p-3 border border-gh-border">
                    <AlertCircle size={13} className="text-accent-amber mt-0.5 flex-shrink-0" />
                    <p className="text-xs font-mono text-fg-muted">{s}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Recommendation */}
          {result.recommendation && (
            <div className="bg-accent-blue/5 border border-accent-blue/20 rounded-lg p-4">
              <div className="text-xs font-mono font-bold text-accent-blue mb-2 uppercase tracking-wider">
                Recommendation
              </div>
              <p className="text-sm font-mono text-fg-muted">{result.recommendation}</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
