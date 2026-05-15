export function scoreColor(score) {
  if (score === null || score === undefined) return "text-slate-500";
  if (score >= 75) return "score-high";
  if (score >= 50) return "score-mid";
  return "score-low";
}

export function scoreBg(score) {
  if (score === null || score === undefined) return "bg-slate-700";
  if (score >= 75) return "bg-accent-green/20";
  if (score >= 50) return "bg-accent-amber/20";
  return "bg-accent-red/20";
}

export function scoreBadgeClass(score) {
  if (score === null || score === undefined) return "badge bg-slate-700/50 text-slate-400";
  if (score >= 75) return "badge-green";
  if (score >= 50) return "badge-amber";
  return "badge-red";
}

export function formatScore(score) {
  if (score === null || score === undefined) return "—";
  return `${Math.round(score)}`;
}

export function formatLatency(ms) {
  if (!ms) return "—";
  return ms >= 1000 ? `${(ms / 1000).toFixed(1)}s` : `${Math.round(ms)}ms`;
}

export function timeAgo(isoString) {
  if (!isoString) return "—";
  const date = new Date(isoString);
  const diff = Date.now() - date.getTime();
  const minutes = Math.floor(diff / 60000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
}

export function statusColor(status) {
  const map = {
    completed: "badge-green",
    running: "badge-cyan",
    pending: "badge-amber",
    failed: "badge-red",
  };
  return map[status] || "badge";
}

export function truncate(str, n = 120) {
  if (!str) return "";
  return str.length > n ? str.slice(0, n) + "…" : str;
}

export const DOMAINS = ["general", "math", "coding", "legal", "medical", "science", "creative"];
export const MODELS = ["claude-sonnet-4-20250514", "claude-opus-4-20250514", "claude-haiku-4-5-20251001"];
