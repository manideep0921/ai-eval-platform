import React from "react";

export default function EmptyState({ icon: Icon, title, description, action }) {
  return (
    <div className="flex flex-col items-center justify-center py-20 text-center animate-fade-in">
      {Icon && (
        <div className="w-14 h-14 rounded-lg bg-gh-inset border border-gh-border flex items-center justify-center mb-4">
          <Icon size={22} className="text-fg-subtle" />
        </div>
      )}
      <h3 className="font-semibold text-fg-muted mb-1">
        {title}
      </h3>
      {description && (
        <p className="text-sm font-mono text-fg-subtle max-w-xs mb-5 leading-relaxed">{description}</p>
      )}
      {action}
    </div>
  );
}
