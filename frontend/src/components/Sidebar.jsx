import React from "react";
import { NavLink } from "react-router-dom";
import {
  LayoutDashboard, FlaskConical, Swords, AlertTriangle,
  TrendingDown, Sparkles, Activity,
} from "lucide-react";

const links = [
  { to: "/",              label: "Dashboard",     icon: LayoutDashboard, exact: true  },
  { to: "/evaluate",      label: "Evaluate",      icon: FlaskConical,    exact: false },
  { to: "/adversarial",   label: "Adversarial",   icon: Swords,          exact: false },
  { to: "/hallucination", label: "Hallucination", icon: AlertTriangle,   exact: false },
  { to: "/regression",    label: "Regression",    icon: TrendingDown,    exact: false },
  { to: "/self-improve",  label: "Self-Improve",  icon: Sparkles,        exact: false },
];

export default function Sidebar() {
  return (
    <aside className="fixed left-0 top-0 h-screen w-56 bg-gh-overlay border-r border-gh-border flex flex-col z-50">
      {/* Logo */}
      <div className="px-4 pt-5 pb-4 border-b border-gh-border">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-md bg-gh-inset border border-gh-border flex items-center justify-center flex-shrink-0">
            <Activity size={15} className="text-accent-blue" />
          </div>
          <div>
            <div className="text-sm font-semibold text-fg-default leading-none">AI Eval</div>
            <div className="text-xs text-fg-subtle leading-none mt-0.5 font-mono">Platform v1.0</div>
          </div>
        </div>
      </div>

      {/* Nav */}
      <nav className="flex-1 px-2 py-3 space-y-0.5 overflow-y-auto">
        <div className="text-xs font-semibold text-fg-subtle uppercase tracking-wider px-3 mb-2">
          Navigation
        </div>
        {links.map(({ to, label, icon: Icon, exact }) => (
          <NavLink
            key={to}
            to={to}
            end={exact}
            className={({ isActive }) => `nav-link ${isActive ? "active" : ""}`}
          >
            <Icon size={15} className="flex-shrink-0" />
            <span className="flex-1 truncate">{label}</span>
          </NavLink>
        ))}
      </nav>

      {/* Footer */}
      <div className="px-4 py-4 border-t border-gh-border">
        <div className="text-xs text-fg-subtle font-mono">Powered by Claude API</div>
      </div>
    </aside>
  );
}
