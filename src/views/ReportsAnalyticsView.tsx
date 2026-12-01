import { useMemo } from "react";
import { Download, Printer } from "lucide-react";
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  CATEGORIES,
  computeBeforeAfterRecurrenceData,
  computeDepartmentPerformance,
  computeLocalityGeoSummaries,
  computeOverviewMetrics,
  exportGrievancesToCsv,
} from "../services/analyticsService";
import type {
  Grievance,
  PreventiveActionPlan,
  RepeatCluster,
} from "../types/grievance";
import { PlanStatusText, RiskLevelText } from "../components/StatusText";

interface ReportsAnalyticsViewProps {
  grievances: Grievance[];
  clusters: RepeatCluster[];
  plans: PreventiveActionPlan[];
}

export function ReportsAnalyticsView({
  grievances,
  clusters,
  plans,
}: ReportsAnalyticsViewProps) {
  const metrics = useMemo(
    () => computeOverviewMetrics(grievances, clusters),
    [grievances, clusters]
  );

  const deptRows = useMemo(
    () => computeDepartmentPerformance(grievances, clusters),
    [grievances, clusters]
  );

  const geoRows = useMemo(
    () =>
      computeLocalityGeoSummaries(grievances, clusters).sort(
        (a, b) => b.repeatPercentage - a.repeatPercentage
      ),
    [grievances, clusters]
  );

  const recurrenceTrend = useMemo(
    () => computeBeforeAfterRecurrenceData(plans),
    [plans]
  );

  const categoryBreakdown = useMemo(
    () =>
      CATEGORIES.map((c) => {
        const count = grievances.filter((g) => g.category === c).length;
        return {
          category: c,
          count,
          pct: grievances.length > 0 ? Math.round((count / grievances.length) * 100) : 0,
        };
      }).sort((a, b) => b.count - a.count),
    [grievances]
  );

  return (
    <div className="space-y-6">
      {/* Report Action Header */}
      <div className="bg-white border border-slate-200 rounded-lg p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 no-print">
        <div>
          <h2 className="font-display text-base font-semibold text-slate-900">
            Executive Root-Cause & Prevention Report
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Consolidated intelligence summary for Bhopal Municipal Commissionerate · Generated from live demonstration records.
          </p>
        </div>
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() =>
              exportGrievancesToCsv(
                grievances,
                `bhopal_grievance_intelligence_${new Date().toISOString().slice(0, 10)}.csv`
              )
            }
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Export CSV</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-[#2457D6] rounded-md hover:bg-[#1D46B0] whitespace-nowrap"
          >
            <Printer className="h-3.5 w-3.5" />
            <span>Print / Save PDF Report</span>
          </button>
        </div>
      </div>

      {/* Printable Report Document */}
      <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-6">
        <div className="border-b border-slate-200 pb-4 flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
              Executive Administrative Brief (Fictional Demonstration Data)
            </div>
            <h1 className="font-display text-xl font-bold text-slate-900 mt-1">
              Grievance Root-Cause Intelligence & Prevention Summary
            </h1>
          </div>
          <div className="text-xs text-slate-500 font-mono">
            Report Date: 2026-11-30 · Scope: Bhopal Municipal Wards
          </div>
        </div>

        {/* Summary KPI Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4 text-xs">
          <div className="p-3 bg-[#F5F7FA] rounded border border-slate-200">
            <div className="text-slate-500">Total Grievances</div>
            <div className="font-mono text-lg font-bold text-slate-900 tabular-nums mt-0.5">
              {metrics.total}
            </div>
          </div>
          <div className="p-3 bg-[#F5F7FA] rounded border border-slate-200">
            <div className="text-slate-500">Confirmed Resolved</div>
            <div className="font-mono text-lg font-bold text-[#13B8A6] tabular-nums mt-0.5">
              {metrics.resolved}
            </div>
          </div>
          <div className="p-3 bg-[#F5F7FA] rounded border border-slate-200">
            <div className="text-slate-500">Repeat Rate</div>
            <div className="font-mono text-lg font-bold text-[#DC4545] tabular-nums mt-0.5">
              {metrics.repeatComplaintRate}%
            </div>
          </div>
          <div className="p-3 bg-[#F5F7FA] rounded border border-slate-200">
            <div className="text-slate-500">Repeat Clusters</div>
            <div className="font-mono text-lg font-bold text-slate-900 tabular-nums mt-0.5">
              {clusters.length}
            </div>
          </div>
          <div className="p-3 bg-[#F5F7FA] rounded border border-slate-200">
            <div className="text-slate-500">Preventive Plans</div>
            <div className="font-mono text-lg font-bold text-[#2457D6] tabular-nums mt-0.5">
              {plans.length}
            </div>
          </div>
          <div className="p-3 bg-[#F5F7FA] rounded border border-slate-200">
            <div className="text-slate-500">Avg Resolution</div>
            <div className="font-mono text-lg font-bold text-slate-900 tabular-nums mt-0.5">
              {metrics.avgResolutionHours}h
            </div>
          </div>
        </div>

        {/* Before-and-After Recurrence Impact Chart */}
        <div className="space-y-2">
          <h3 className="font-display text-sm font-semibold text-slate-900">
            Before-and-After Recurrence Impact (Symptom Patching vs. Root-Cause Prevention)
          </h3>
          <p className="text-xs text-slate-500">
            Projected weekly complaint trajectory without systemic action compared against observed/modeled trajectory following Preventive Action Center interventions.
          </p>
          <div className="h-64 w-full pt-2">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={recurrenceTrend} margin={{ top: 8, right: 16, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="week" tick={{ fontSize: 11, fill: "#64748B" }} />
                <YAxis tick={{ fontSize: 11, fill: "#64748B" }} />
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
                  dataKey="withoutPrevention"
                  name="Baseline / Symptom-Only Trajectory (Tickets/Wk)"
                  stroke="#DC4545"
                  strokeDasharray="5 5"
                  strokeWidth={2}
                />
                <Line
                  type="monotone"
                  dataKey="withPrevention"
                  name="With Root-Cause Prevention (Tickets/Wk)"
                  stroke="#13B8A6"
                  strokeWidth={2.5}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Categories + High-Risk Locations */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 pt-4 border-t border-slate-200">
          <div>
            <h3 className="font-display text-sm font-semibold text-slate-900 mb-3">
              Major Complaint Categories
            </h3>
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 text-left">
                  <th className="py-2">Category</th>
                  <th className="py-2 text-right">Volume</th>
                  <th className="py-2 text-right">Share</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {categoryBreakdown.map((item) => (
                  <tr key={item.category}>
                    <td className="py-2 font-medium text-slate-800">{item.category}</td>
                    <td className="py-2 text-right font-mono tabular-nums">{item.count}</td>
                    <td className="py-2 text-right font-mono tabular-nums text-slate-600">
                      {item.pct}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div>
            <h3 className="font-display text-sm font-semibold text-slate-900 mb-3">
              High-Risk Locations & Repeat Exposure
            </h3>
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 text-left">
                  <th className="py-2">Locality</th>
                  <th className="py-2">Primary Domain</th>
                  <th className="py-2 text-right">Tickets</th>
                  <th className="py-2 text-right">Repeat %</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {geoRows.slice(0, 6).map((loc) => (
                  <tr key={loc.locality}>
                    <td className="py-2 font-medium text-slate-800">{loc.locality}</td>
                    <td className="py-2 text-slate-600">{loc.dominantCategory}</td>
                    <td className="py-2 text-right font-mono tabular-nums">
                      {loc.totalComplaints}
                    </td>
                    <td className="py-2 text-right font-mono tabular-nums font-semibold text-[#DC4545]">
                      {loc.repeatPercentage}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Recurring Clusters & Root Causes */}
        <div className="pt-4 border-t border-slate-200">
          <h3 className="font-display text-sm font-semibold text-slate-900 mb-3">
            Identified Root Causes & Recurring Clusters
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full text-xs border-collapse text-left">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2 pr-4">Cluster</th>
                  <th className="py-2 pr-4">Location</th>
                  <th className="py-2 pr-4">Suspected Systemic Root Cause</th>
                  <th className="py-2 pr-4 text-right">Tickets</th>
                  <th className="py-2">Risk</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {clusters.map((c) => (
                  <tr key={c.id}>
                    <td className="py-2.5 pr-4 font-medium text-slate-900">{c.title}</td>
                    <td className="py-2.5 pr-4 text-slate-600 whitespace-nowrap">{c.location}</td>
                    <td className="py-2.5 pr-4 text-slate-700">{c.commonRootCause}</td>
                    <td className="py-2.5 pr-4 text-right font-mono tabular-nums">
                      {c.complaints.length}
                    </td>
                    <td className="py-2.5 whitespace-nowrap">
                      <RiskLevelText level={c.riskLevel} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Department & Preventive Plans Summary */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 pt-4 border-t border-slate-200">
          <div>
            <h3 className="font-display text-sm font-semibold text-slate-900 mb-3">
              Department SLA & Repeat Summary
            </h3>
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 text-left">
                  <th className="py-2">Department</th>
                  <th className="py-2 text-right">Resolved</th>
                  <th className="py-2 text-right">Repeat %</th>
                  <th className="py-2 text-right">SLA %</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {deptRows.map((d) => (
                  <tr key={d.department}>
                    <td className="py-2 font-medium text-slate-800">{d.department}</td>
                    <td className="py-2 text-right font-mono tabular-nums">
                      {d.resolved}/{d.total}
                    </td>
                    <td className="py-2 text-right font-mono tabular-nums text-[#DC4545]">
                      {d.repeatRate}%
                    </td>
                    <td className="py-2 text-right font-mono tabular-nums">
                      {d.slaComplianceRate}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div>
            <h3 className="font-display text-sm font-semibold text-slate-900 mb-3">
              Active Preventive Interventions ({plans.length})
            </h3>
            <div className="divide-y divide-slate-100">
              {plans.map((p) => (
                <div key={p.id} className="py-2 flex items-center justify-between gap-3 text-xs">
                  <div className="min-w-0">
                    <div className="font-medium text-slate-900 truncate">{p.problemTitle}</div>
                    <div className="text-[11px] text-slate-500">
                      {p.responsibleDepartment} · Target {p.suggestedDeadline}
                    </div>
                  </div>
                  <PlanStatusText status={p.status} />
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
