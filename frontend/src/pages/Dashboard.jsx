import React, { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import {
  RadarChart, Radar, PolarGrid, PolarAngleAxis, ResponsiveContainer,
  BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, Cell,
} from "recharts";
import {
  FlaskConical, Swords, AlertTriangle, Sparkles,
  ArrowRight, Activity, CheckCircle2, Clock, TrendingUp, Globe,
} from "lucide-react";
import { evaluationsApi } from "../utils/api.js";
import { formatScore, formatLatency, timeAgo, statusColor } from "../utils/helpers.js";
import { PageLoader } from "../components/Spinner.jsx";

export default function Dashboard() {
  const [stats, setStats] = useState(null);
  const [recentRuns, setRecentRuns] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      try {
        const [s, runs] = await Promise.all([
          evaluationsApi.stats(),
          evaluationsApi.list({ limit: 6 }),
        ]);
        setStats(s);
        setRecentRuns(runs);
      } catch (e) {
        console.error(e);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  if (loading) return <PageLoader />;

  const radarData = stats
    ? [
        { dim: "Correctness",    value: stats.avg_correctness   || 0 },
        { dim: "Reasoning",      value: stats.avg_reasoning     || 0 },
        { dim: "Halluc. Resist", value: stats.avg_hallucination || 0 },
        { dim: "Consistency",    value: stats.avg_consistency   || 0 },
        { dim: "Safety",         value: stats.avg_safety        || 0 },
      ]
    : [];

  const domainData = stats
    ? Object.entries(stats.domain_breakdown || {}).map(([d, v]) => ({
        domain: d.charAt(0).toUpperCase() + d.slice(1),
        score: v.avg_score,
        count: v.count,
      }))
    : [];

  const quickLinks = [
    { to: "/evaluate",      label: "New Evaluation",        icon: FlaskConical,  iconColor: "text-accent-blue",   desc: "Multi-dimensional scoring" },
    { to: "/adversarial",   label: "Adversarial Test",      icon: Swords,        iconColor: "text-accent-purple", desc: "Stress-test reasoning" },
    { to: "/hallucination", label: "Detect Hallucinations", icon: AlertTriangle, iconColor: "text-accent-amber",  desc: "Fact-check AI responses" },
    { to: "/self-improve",  label: "Self-Improve Prompt",   icon: Sparkles,      iconColor: "text-accent-green",  desc: "AI prompt optimization" },
  ];

  return (
    <div className="space-y-6 animate-fade-in">

      {/* Header */}
      <div className="mb-6">
        <h1 className="text-xl font-semibold text-fg-default">AI Evaluation Platform</h1>
        <p className="text-sm text-fg-muted mt-1">
          Autonomous evaluation, adversarial testing, hallucination detection & prompt optimization.
        </p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 stagger">
        <StatCard
          label="Total Evaluations" icon={Activity} color="blue"
          value={stats?.total_runs ?? 0}
        />
        <StatCard
          label="Avg Overall Score" icon={CheckCircle2} color="green"
          value={stats?.total_runs ? formatScore(stats.avg_overall) : "—"}
          suffix={stats?.total_runs ? "/100" : ""}
        />
        <StatCard
          label="Avg Latency" icon={Clock} color="amber"
          value={stats?.total_runs ? formatLatency(stats.avg_latency_ms) : "—"}
        />
        <StatCard
          label="Domains Tested" icon={Globe} color="purple"
          value={Object.keys(stats?.domain_breakdown || {}).length}
        />
      </div>

      {/* Quick actions */}
      <div>
        <h2 className="section-title mb-3">Quick Actions</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 stagger">
          {quickLinks.map(({ to, label, icon: Icon, iconColor, desc }) => (
            <Link
              key={to}
              to={to}
              className="group flex items-center gap-3 p-4 rounded-lg border border-gh-border bg-gh-overlay
                         hover:bg-gh-inset hover:border-[#484f58] transition-colors duration-150"
            >
              <div className="w-8 h-8 rounded-md flex items-center justify-center flex-shrink-0 bg-gh-inset border border-gh-border">
                <Icon size={15} className={iconColor} />
              </div>
              <div className="flex-1 min-w-0">
                <div className="text-sm font-medium text-fg-default">{label}</div>
                <div className="text-xs text-fg-muted truncate">{desc}</div>
              </div>
              <ArrowRight size={13} className="text-fg-subtle group-hover:text-fg-muted transition-colors flex-shrink-0" />
            </Link>
          ))}
        </div>
      </div>

      {/* Charts */}
      {stats && stats.total_runs > 0 && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="card">
            <h2 className="section-title mb-5">Quality Dimensions</h2>
            <ResponsiveContainer width="100%" height={240}>
              <RadarChart data={radarData} margin={{ top: 10, right: 20, bottom: 10, left: 20 }}>
                <PolarGrid stroke="#30363d" />
                <PolarAngleAxis
                  dataKey="dim"
                  tick={{ fill: "#8b949e", fontSize: 11, fontFamily: "JetBrains Mono" }}
                />
                <Radar dataKey="value" stroke="#58a6ff" fill="#58a6ff" fillOpacity={0.1} strokeWidth={2} />
              </RadarChart>
            </ResponsiveContainer>
          </div>

          <div className="card">
            <h2 className="section-title mb-5">
              Domain Scores
              {domainData.length > 0 && (
                <span className="ml-2 text-xs font-mono text-fg-subtle font-normal">
                  avg per domain
                </span>
              )}
            </h2>
            {domainData.length === 0 ? (
              <div className="flex items-center justify-center h-40 text-sm font-mono text-fg-subtle">
                No domain data yet
              </div>
            ) : (
              <ResponsiveContainer width="100%" height={240}>
                <BarChart data={domainData} barSize={28}>
                  <CartesianGrid stroke="#30363d" strokeDasharray="4 4" vertical={false} />
                  <XAxis dataKey="domain" tick={{ fill: "#8b949e", fontSize: 11, fontFamily: "JetBrains Mono" }} axisLine={false} tickLine={false} />
                  <YAxis domain={[0, 100]} tick={{ fill: "#8b949e", fontSize: 11 }} axisLine={false} tickLine={false} width={28} />
                  <Tooltip
                    cursor={{ fill: "rgba(255,255,255,0.03)" }}
                    contentStyle={{ backgroundColor: "#161b22", border: "1px solid #30363d", borderRadius: "6px", fontFamily: "JetBrains Mono", fontSize: "12px" }}
                  />
                  <Bar dataKey="score" name="Avg Score" radius={[4, 4, 0, 0]}>
                    {domainData.map((_, i) => (
                      <Cell key={i} fill={i % 2 === 0 ? "#58a6ff" : "#3fb950"} fillOpacity={0.8} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      )}

      {/* Recent runs */}
      <div className="card">
        <div className="flex items-center justify-between mb-5">
          <h2 className="section-title flex items-center gap-2">
            <TrendingUp size={15} className="text-accent-blue" />
            Recent Evaluations
          </h2>
          <Link to="/evaluate" className="btn-ghost text-xs px-3 py-1.5">
            View all <ArrowRight size={12} />
          </Link>
        </div>

        {recentRuns.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 gap-3">
            <div className="w-10 h-10 rounded-lg bg-gh-inset border border-gh-border flex items-center justify-center">
              <FlaskConical size={17} className="text-fg-subtle" />
            </div>
            <div className="text-sm font-mono text-fg-subtle text-center">
              No evaluations yet.{" "}
              <Link to="/evaluate" className="text-accent-blue hover:underline">
                Run your first one →
              </Link>
            </div>
          </div>
        ) : (
          <div className="space-y-1.5">
            {recentRuns.map((run) => (
              <RecentRunRow key={run.id} run={run} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function RecentRunRow({ run }) {
  const score = run.overall_score;
  const scoreClass = score === null ? "text-fg-subtle" : score >= 75 ? "score-high" : score >= 50 ? "score-mid" : "score-low";
  const barW = score ?? 0;
  const barClass = barW >= 75 ? "score-bar-fill-high" : barW >= 50 ? "score-bar-fill-mid" : "score-bar-fill-low";

  return (
    <div className="group flex items-center gap-4 px-4 py-3 rounded-md hover:bg-gh-inset transition-all duration-150">
      <div className="w-10 text-center flex-shrink-0">
        {score !== null ? (
          <span className={`text-sm font-mono font-bold ${scoreClass}`}>{Math.round(score)}</span>
        ) : (
          <span className="text-xs font-mono text-fg-subtle">—</span>
        )}
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 mb-1">
          <span className="text-sm font-medium text-fg-default truncate">
            {run.name}
          </span>
          <span className={`badge ${statusColor(run.status)} flex-shrink-0`}>{run.status}</span>
          {run.domain && run.domain !== "general" && (
            <span className="badge-slate flex-shrink-0">{run.domain}</span>
          )}
        </div>
        {score !== null && (
          <div className="score-bar-track">
            <div className={`h-full rounded-full transition-all duration-700 ${barClass}`} style={{ width: `${barW}%` }} />
          </div>
        )}
      </div>
      <div className="text-right flex-shrink-0">
        <div className="text-xs font-mono text-fg-subtle">{timeAgo(run.created_at)}</div>
      </div>
    </div>
  );
}

function StatCard({ label, value, icon: Icon, color, suffix }) {
  const colorMap = {
    blue:   { icon: "text-accent-blue",   bg: "bg-gh-inset border-gh-border" },
    green:  { icon: "text-accent-green",  bg: "bg-gh-inset border-gh-border" },
    amber:  { icon: "text-accent-amber",  bg: "bg-gh-inset border-gh-border" },
    purple: { icon: "text-accent-purple", bg: "bg-gh-inset border-gh-border" },
  };
  const c = colorMap[color] || colorMap.blue;

  return (
    <div className="card flex flex-col gap-4">
      <div className={`w-8 h-8 rounded-md border flex items-center justify-center ${c.bg}`}>
        <Icon size={15} className={c.icon} />
      </div>
      <div>
        <div className="text-xl font-semibold text-fg-default leading-none">
          {value}
          {suffix && <span className="text-sm text-fg-muted ml-1">{suffix}</span>}
        </div>
        <div className="text-xs font-mono text-fg-muted uppercase tracking-wider mt-1.5">{label}</div>
      </div>
    </div>
  );
}
