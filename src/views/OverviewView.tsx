import { useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  Clock,
  Cpu,
  FileCheck2,
  Inbox,
  Repeat,
  Search,
  ShieldAlert,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  CATEGORIES,
  DEPARTMENTS,
  compute30DayTrend,
  computeOverviewMetrics,
} from "../services/analyticsService";
import type {
  ActiveNavSection,
  Grievance,
  RepeatCluster,
} from "../types/grievance";
import { PriorityIndicator, RiskLevelText, StatusIndicator } from "../components/StatusText";

interface OverviewViewProps {
  grievances: Grievance[];
  clusters: RepeatCluster[];
  onNavigate: (section: ActiveNavSection) => void;
  onInspectGrievance: (grievanceId: string) => void;
  onAnalyzeGrievance: (grievanceId: string) => void;
  onOpenCluster: (clusterId: string) => void;
}

const CATEGORY_COLORS = [
  "#2457D6",
  "#13B8A6",
  "#F59E0B",
  "#DC4545",
  "#64748B",
  "#94A3B8",
];

export function OverviewView({
  grievances,
  clusters,
  onNavigate,
  onInspectGrievance,
  onAnalyzeGrievance,
  onOpenCluster,
}: OverviewViewProps) {
  const [tableSearch, setTableSearch] = useState("");

  const metrics = useMemo(
    () => computeOverviewMetrics(grievances, clusters),
    [grievances, clusters]
  );

  const trendData = useMemo(() => compute30DayTrend(grievances), [grievances]);

  const deptDistribution = useMemo(
    () =>
      DEPARTMENTS.map((dept) => ({
        department: dept.replace(" & Infrastructure", " & Infra").replace("Municipal Corporation", "Municipal Corp"),
        fullName: dept,
        total: grievances.filter((g) => g.department === dept).length,
        unresolved: grievances.filter(
          (g) => g.department === dept && g.status !== "Resolved"
        ).length,
      })),
    [grievances]
  );

  const categoryDistribution = useMemo(
    () =>
      CATEGORIES.map((cat) => ({
        name: cat,
        value: grievances.filter((g) => g.category === cat).length,
      })).filter((item) => item.value > 0),
    [grievances]
  );

  const rootCauseDistribution = useMemo(() => {
    const counts = new Map<string, number>();
    for (const c of clusters) {
      counts.set(c.rootCauseType, (counts.get(c.rootCauseType) ?? 0) + c.complaints.length);
    }
    if (counts.size === 0) {
      counts.set("Infrastructure", 0);
      counts.set("Operational", 0);
    }
    const entries = Array.from(counts.entries()).sort((a, b) => b[1] - a[1]);
    const maxVal = Math.max(1, ...entries.map((e) => e[1]));
    return entries.map(([type, count]) => ({
      type,
      count,
      pct: Math.round((count / maxVal) * 100),
    }));
  }, [clusters]);

  const criticalAlerts = useMemo(
    () => clusters.filter((c) => c.riskLevel === "Critical" || c.riskLevel === "High").slice(0, 4),
    [clusters]
  );

  const recentFiltered = useMemo(() => {
    const q = tableSearch.trim().toLowerCase();
    return [...grievances]
      .sort((a, b) => b.submittedAt.localeCompare(a.submittedAt))
      .filter((g) => {
        if (!q) return true;
        return (
          g.id.toLowerCase().includes(q) ||
          g.category.toLowerCase().includes(q) ||
          g.location.toLowerCase().includes(q) ||
          g.department.toLowerCase().includes(q) ||
          g.description.toLowerCase().includes(q)
        );
      })
      .slice(0, 8);
  }, [grievances, tableSearch]);

  const kpiCards = [
    {
      label: "Total Grievances Received",
      value: metrics.total,
      sub: "Simulated Bhopal zone records",
      icon: Inbox,
      tone: "text-[#2457D6]",
    },
    {
      label: "Resolved Grievances",
      value: metrics.resolved,
      sub: `${metrics.total > 0 ? Math.round((metrics.resolved / metrics.total) * 100) : 0}% closure rate`,
      icon: FileCheck2,
      tone: "text-[#13B8A6]",
    },
    {
      label: "Pending & Active",
      value: metrics.pending,
      sub: `${metrics.reopened} reopened after fix`,
      icon: Clock,
      tone: "text-[#F59E0B]",
    },
    {
      label: "Repeat Complaint Rate",
      value: `${metrics.repeatComplaintRate}%`,
      sub: "Linked or clustered recurrences",
      icon: Repeat,
      tone: "text-[#DC4545]",
    },
    {
      label: "Avg Resolution Time",
      value: `${metrics.avgResolutionHours}h`,
      sub: `${(metrics.avgResolutionHours / 24).toFixed(1)} days mean turnaround`,
      icon: Clock,
      tone: "text-slate-700",
    },
    {
      label: "High-Risk Systemic Issues",
      value: metrics.highRiskSystemicCount,
      sub: "Active recurring clusters",
      icon: ShieldAlert,
      tone: "text-[#DC4545]",
    },
  ];

  return (
    <div className="space-y-6">
      {/* Context strip */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white border border-slate-200 rounded-lg px-5 py-3.5">
        <div>
          <p className="text-sm font-medium text-slate-900">
            From Complaint Resolution to Root-Cause Prevention
          </p>
          <p className="text-xs text-slate-500 mt-0.5">
            Fictional Bhopal Municipal Demonstration Data · {clusters.length} recurring complaint clusters identified across 8 localities
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate("grievances")}
            className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap"
          >
            Browse All Grievances
          </button>
          <button
            type="button"
            onClick={() => onNavigate("ai-analysis")}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-[#2457D6] rounded-md hover:bg-[#1D46B0] transition-colors whitespace-nowrap"
          >
            <Cpu className="h-3.5 w-3.5" />
            <span>Open AI Root-Cause Studio</span>
          </button>
        </div>
      </div>

      {/* 6 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
        {kpiCards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className="bg-white border border-slate-200 rounded-lg p-4 flex flex-col justify-between"
            >
              <div className="flex items-start justify-between gap-2">
                <span className="text-xs font-medium text-slate-500 leading-snug">
                  {card.label}
                </span>
                <Icon className={`h-4 w-4 shrink-0 ${card.tone}`} />
              </div>
              <div className="mt-3">
                <div className="font-display text-2xl font-bold text-slate-900 tabular-nums">
                  {card.value}
                </div>
                <div className="text-[11px] text-slate-500 mt-1 truncate">{card.sub}</div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Row 1 Charts: Trends (8 cols) + Categories Donut (4 cols) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <div className="xl:col-span-8 bg-white border border-slate-200 rounded-lg p-5">
          <div className="flex items-center justify-between gap-4 mb-4">
            <div>
              <h2 className="font-display text-sm font-semibold text-slate-900">
                Grievance Trends (Last 30 Days)
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Daily complaints received vs. confirmed resolved across Bhopal wards
              </p>
            </div>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={trendData} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 11, fill: "#64748B" }}
                  tickLine={false}
                  axisLine={{ stroke: "#E2E8F0" }}
                  interval={4}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fontSize: 11, fill: "#64748B" }}
                  tickLine={false}
                  axisLine={false}
                />
                <Tooltip
                  contentStyle={{
                    fontSize: "12px",
                    borderRadius: "6px",
                    borderColor: "#E2E8F0",
                  }}
                />
                <Legend wrapperStyle={{ fontSize: "12px" }} />
                <Line
                  type="monotone"
                  dataKey="received"
                  name="Received"
                  stroke="#2457D6"
                  strokeWidth={2}
                  dot={false}
                  activeDot={{ r: 4 }}
                />
                <Line
                  type="monotone"
                  dataKey="resolved"
                  name="Resolved"
                  stroke="#13B8A6"
                  strokeWidth={2}
                  dot={false}
                  activeDot={{ r: 4 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="xl:col-span-4 bg-white border border-slate-200 rounded-lg p-5 flex flex-col">
          <h2 className="font-display text-sm font-semibold text-slate-900">
            Complaint Categories
          </h2>
          <p className="text-xs text-slate-500 mt-0.5 mb-2">
            Share of grievances by civic service domain
          </p>
          <div className="h-52 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={categoryDistribution}
                  dataKey="value"
                  nameKey="name"
                  innerRadius={48}
                  outerRadius={78}
                  paddingAngle={2}
                >
                  {categoryDistribution.map((entry, idx) => (
                    <Cell
                      key={entry.name}
                      fill={CATEGORY_COLORS[idx % CATEGORY_COLORS.length]}
                    />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{
                    fontSize: "12px",
                    borderRadius: "6px",
                    borderColor: "#E2E8F0",
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 mt-2 pt-3 border-t border-slate-100">
            {categoryDistribution.map((item, idx) => (
              <div key={item.name} className="flex items-center justify-between text-xs">
                <span className="flex items-center gap-1.5 text-slate-700 truncate">
                  <span
                    className="h-2.5 w-2.5 rounded-xs shrink-0"
                    style={{
                      backgroundColor: CATEGORY_COLORS[idx % CATEGORY_COLORS.length],
                    }}
                  />
                  <span className="truncate">{item.name}</span>
                </span>
                <span className="font-mono font-medium text-slate-900 tabular-nums">
                  {item.value}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Row 2: Department Bar Chart + Root Cause Breakdown + Critical Alerts */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <div className="xl:col-span-5 bg-white border border-slate-200 rounded-lg p-5">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h2 className="font-display text-sm font-semibold text-slate-900">
                Department-wise Distribution
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Total assigned vs. currently unresolved complaints
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate("departments")}
              className="text-xs font-medium text-[#2457D6] hover:underline whitespace-nowrap"
            >
              View Matrix
            </button>
          </div>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={deptDistribution}
                layout="vertical"
                margin={{ top: 4, right: 12, left: 10, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" horizontal={false} />
                <XAxis
                  type="number"
                  allowDecimals={false}
                  tick={{ fontSize: 11, fill: "#64748B" }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  type="category"
                  dataKey="department"
                  width={108}
                  tick={{ fontSize: 11, fill: "#334155" }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={{
                    fontSize: "12px",
                    borderRadius: "6px",
                    borderColor: "#E2E8F0",
                  }}
                />
                <Bar dataKey="total" name="Total" fill="#2457D6" radius={[0, 3, 3, 0]} barSize={10} />
                <Bar
                  dataKey="unresolved"
                  name="Unresolved"
                  fill="#F59E0B"
                  radius={[0, 3, 3, 0]}
                  barSize={10}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="xl:col-span-3 bg-white border border-slate-200 rounded-lg p-5 flex flex-col justify-between">
          <div>
            <h2 className="font-display text-sm font-semibold text-slate-900">
              Root Cause Distribution
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Systemic drivers across detected clusters
            </p>
            <div className="mt-5 space-y-4">
              {rootCauseDistribution.map((rc) => (
                <div key={rc.type}>
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <span className="font-medium text-slate-800">{rc.type}</span>
                    <span className="font-mono text-slate-600 tabular-nums">
                      {rc.count} complaints
                    </span>
                  </div>
                  <div className="h-2 w-full bg-slate-100 rounded-xs overflow-hidden">
                    <div
                      className="h-full bg-[#2457D6]"
                      style={{ width: `${rc.pct}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
          <div className="mt-6 pt-3 border-t border-slate-100 text-[11px] text-slate-500">
            Root causes reflect inferred systemic drivers pending field sign-off.
          </div>
        </div>

        <div className="xl:col-span-4 bg-white border border-slate-200 rounded-lg p-5 flex flex-col">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h2 className="font-display text-sm font-semibold text-slate-900">
                Critical Systemic Alerts
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Emerging clusters requiring preventive action
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate("repeat-intelligence")}
              className="text-xs font-medium text-[#2457D6] hover:underline whitespace-nowrap"
            >
              All Clusters
            </button>
          </div>

          <div className="divide-y divide-slate-100 flex-1">
            {criticalAlerts.length === 0 ? (
              <p className="text-xs text-slate-500 py-6">
                No high-risk recurring clusters detected in selected window.
              </p>
            ) : (
              criticalAlerts.map((cluster) => (
                <div key={cluster.id} className="py-3 first:pt-1 last:pb-1">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-start gap-2 min-w-0">
                      <AlertTriangle
                        className={`h-4 w-4 mt-0.5 shrink-0 ${
                          cluster.riskLevel === "Critical"
                            ? "text-[#DC4545]"
                            : "text-[#F59E0B]"
                        }`}
                      />
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-slate-900 truncate">
                          {cluster.title}
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
                          {cluster.complaints.length} linked tickets · Mean gap {cluster.meanGapDays}d
                        </div>
                      </div>
                    </div>
                    <RiskLevelText level={cluster.riskLevel} />
                  </div>
                  <div className="mt-2 flex items-center justify-between gap-2 pl-6">
                    <span className="text-[11px] text-slate-600 truncate">
                      {cluster.department}
                    </span>
                    <button
                      type="button"
                      onClick={() => onOpenCluster(cluster.id)}
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-[#2457D6] hover:underline whitespace-nowrap shrink-0"
                    >
                      <span>Investigate</span>
                      <ArrowRight className="h-3 w-3" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Row 3: Recent Grievances Table */}
      <div className="bg-white border border-slate-200 rounded-lg">
        <div className="px-5 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-sm font-semibold text-slate-900">
              Recent Grievances
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Click any grievance to inspect full history or run Gemini AI Root-Cause Analysis
            </p>
          </div>
          <div className="relative w-full sm:w-72">
            <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={tableSearch}
              onChange={(e) => setTableSearch(e.target.value)}
              placeholder="Filter recent table..."
              className="w-full h-8 pl-8 pr-3 text-xs bg-[#F5F7FA] border border-slate-200 rounded-md focus:outline-none focus:border-[#2457D6] focus:bg-white"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold text-slate-600 uppercase tracking-wider">
                <th className="py-2.5 px-4">Complaint ID</th>
                <th className="py-2.5 px-4">Category</th>
                <th className="py-2.5 px-4">Location</th>
                <th className="py-2.5 px-4">Department</th>
                <th className="py-2.5 px-4">Priority</th>
                <th className="py-2.5 px-4">Status</th>
                <th className="py-2.5 px-4">Date</th>
                <th className="py-2.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {recentFiltered.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-slate-500">
                    No matching grievances found.
                  </td>
                </tr>
              ) : (
                recentFiltered.map((g) => (
                  <tr
                    key={g.id}
                    className="hover:bg-slate-50/80 transition-colors cursor-pointer"
                    onClick={() => onInspectGrievance(g.id)}
                  >
                    <td className="py-2.5 px-4 font-mono font-medium text-[#2457D6] whitespace-nowrap">
                      {g.id}
                    </td>
                    <td className="py-2.5 px-4 text-slate-800 whitespace-nowrap">
                      {g.category}
                    </td>
                    <td className="py-2.5 px-4 text-slate-700 whitespace-nowrap">
                      {g.location}
                    </td>
                    <td className="py-2.5 px-4 text-slate-600 whitespace-nowrap">
                      {g.department}
                    </td>
                    <td className="py-2.5 px-4 whitespace-nowrap">
                      <PriorityIndicator priority={g.priority} />
                    </td>
                    <td className="py-2.5 px-4 whitespace-nowrap">
                      <StatusIndicator status={g.status} />
                    </td>
                    <td className="py-2.5 px-4 font-mono text-slate-500 tabular-nums whitespace-nowrap">
                      {g.submittedAt}
                    </td>
                    <td
                      className="py-2.5 px-4 text-right whitespace-nowrap"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        onClick={() => onAnalyzeGrievance(g.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-[#2457D6] border border-[#2457D6]/30 rounded hover:bg-[#2457D6]/5 transition-colors"
                      >
                        <Cpu className="h-3 w-3" />
                        <span>Analyze</span>
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
