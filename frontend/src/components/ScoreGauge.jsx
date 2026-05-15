import React from "react";
import { formatScore } from "../utils/helpers.js";

export default function ScoreGauge({ score, label, size = "md" }) {
  const pct = score ?? 0;
  const configs = {
    sm: { r: 18, stroke: 3, dim: 46, textCls: "text-[11px]" },
    md: { r: 26, stroke: 4, dim: 64, textCls: "text-sm" },
    lg: { r: 36, stroke: 5, dim: 86, textCls: "text-xl" },
  };
  const { r, stroke, dim, textCls } = configs[size] || configs.md;
  const circ = 2 * Math.PI * r;
  const offset = circ - (pct / 100) * circ;

  const color = pct >= 75 ? "#3fb950" : pct >= 50 ? "#d29922" : pct === 0 ? "#30363d" : "#f85149";

  return (
    <div className="flex flex-col items-center gap-1.5">
      <div className="relative" style={{ width: dim, height: dim }}>
        <svg width={dim} height={dim} viewBox={`0 0 ${dim} ${dim}`}>
          {/* Track */}
          <circle cx={dim / 2} cy={dim / 2} r={r} fill="none" stroke="#30363d" strokeWidth={stroke} />
          {/* Progress */}
          {pct > 0 && (
            <circle
              cx={dim / 2} cy={dim / 2} r={r}
              fill="none" stroke={color} strokeWidth={stroke}
              strokeLinecap="round"
              strokeDasharray={circ} strokeDashoffset={offset}
              transform={`rotate(-90 ${dim / 2} ${dim / 2})`}
              style={{
                transition: "stroke-dashoffset 0.7s cubic-bezier(0.4,0,0.2,1), stroke 0.3s",
              }}
            />
          )}
        </svg>
        <div className="absolute inset-0 flex items-center justify-center">
          <span className={`font-mono font-bold ${textCls} tabular-nums`} style={{ color }}>
            {score !== null && score !== undefined ? formatScore(score) : "—"}
          </span>
        </div>
      </div>
      {label && (
        <span className="text-xs font-mono text-fg-muted text-center leading-tight max-w-[64px]">
          {label}
        </span>
      )}
    </div>
  );
}
