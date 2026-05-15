import React from "react";

export default function Spinner({ size = "md" }) {
  const sizeMap = {
    sm: "w-4 h-4 border-2",
    md: "w-6 h-6 border-2",
    lg: "w-9 h-9 border-2",
  };
  return (
    <span
      className={`inline-block ${sizeMap[size] || sizeMap.md} border-gh-border border-t-accent-blue rounded-full animate-spin flex-shrink-0`}
    />
  );
}

export function PageLoader() {
  return (
    <div className="flex flex-col items-center justify-center min-h-[280px] gap-4">
      <span className="w-8 h-8 border-2 border-gh-border border-t-accent-blue rounded-full animate-spin block" />
      <span className="text-xs font-mono text-fg-subtle">Loading…</span>
    </div>
  );
}
