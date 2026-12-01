import { useMemo } from "react";
import { AlertTriangle, CheckCircle2, Clock } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { computeDepartmentPerformance } from "../services/analyticsService";
import type { Grievance, RepeatCluster } from "../types/grievance";

interface DepartmentPerformanceViewProps {
  grievances: Grievance[];
  clusters: RepeatCluster[];
}

export function DepartmentPerformanceView({
  grievances,
  clusters,
}: DepartmentPerformanceViewProps) {
  const rows = useMemo(
    () => computeDepartmentPerformance(grievances, clusters),
    [grievances, clusters]
  );

  const chartData = useMemo(
    () =>
      rows.map((r) => ({
        dept: r.department
          .replace(" & Infrastructure", " & Infra")
          .replace("Municipal Corporation", "Municipal Corp"),
        repeatRate: r.repeatRate,
        slaCompliance: r.slaComplianceRate,
        avgHours: r.avgResolutionHours,
      })),
    [rows]
  );

  const highRepeatDepts = rows.filter((r) => r.repeatRate >= 40);
  const slowDepts = rows.filter((r) => r.avgResolutionHours >= 60);
  const improvingDepts = rows.filter((r) => r.trendLabel === "Improving");

  return (
    <div className="space-y-6">
      {/* Analytical Principle Banner */}
      <div className="bg-white border border-slate-200 rounded-lg p-5">
        <h2 className="font-display text-base font-semibold text-slate-900">
          Multi-Dimensional Department Accountability Matrix
        </h2>
        <p className="text-xs text-slate-500 mt-0.5">
          Departments are evaluated on repeat-complaint prevention, SLA adherence, reopened rates, and resolution turnaround—not raw complaint intake volume alone.
        </p>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-4 pt-4 border-t border-slate-100 text-xs">
          <div className="p-3.5 rounded-md bg-red-50/70 border border-red-200/80 space-y-1">
            <div className="flex items-center gap-1.5 font-semibold text-red-900">
              <AlertTriangle className="h-4 w-4 text-[#DC4545]" />
              <span>High Repeat Complaint Rates</span>
            </div>
            <p className="text-red-800 leading-relaxed">
              {highRepeatDepts.length > 0
                ? highRepeatDepts.map((d) => `${d.department} (${d.repeatRate}%)`).join(", ")
                : "None exceeding 40% threshold"}
            </p>
          </div>

          <div className="p-3.5 rounded-md bg-amber-50/70 border border-amber-200/80 space-y-1">
            <div className="flex items-center gap-1.5 font-semibold text-amber-900">
              <Clock className="h-4 w-4 text-[#F59E0B]" />
              <span>Slow Turnaround (&ge; 60 hrs)</span>
            </div>
            <p className="text-amber-800 leading-relaxed">
              {slowDepts.length > 0
                ? slowDepts.map((d) => `${d.department} (${d.avgResolutionHours}h)`).join(", ")
                : "All departments under 60h average"}
            </p>
          </div>

          <div className="p-3.5 rounded-md bg-teal-50/70 border border-teal-200/80 space-y-1">
            <div className="flex items-center gap-1.5 font-semibold text-teal-900">
              <CheckCircle2 className="h-4 w-4 text-[#13B8A6]" />
              <span>Nominal / Improving Control</span>
            </div>
            <p className="text-teal-800 leading-relaxed">
              {improvingDepts.length > 0
                ? improvingDepts.map((d) => d.department).join(", ")
                : "Monitoring ongoing preventive shifts"}
            </p>
          </div>
        </div>
      </div>

      {/* Comparison Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <h3 className="font-display text-sm font-semibold text-slate-900">
            Repeat Complaint Rate vs. SLA Compliance (%)
          </h3>
          <p className="text-xs text-slate-500 mt-0.5 mb-4">
            Highlights symptom-patching vs. durable resolution across departments
          </p>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 8, right: 12, left: -16, bottom: 16 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis
                  dataKey="dept"
                  tick={{ fontSize: 10, fill: "#475569" }}
                  interval={0}
                  angle={-12}
                  textAnchor="end"
                />
                <YAxis
                  domain={[0, 100]}
                  tick={{ fontSize: 11, fill: "#64748B" }}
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
                <Legend wrapperStyle={{ fontSize: "12px" }} />
                <Bar
                  dataKey="slaCompliance"
                  name="SLA Compliance %"
                  fill="#13B8A6"
                  radius={[3, 3, 0, 0]}
                />
                <Bar
                  dataKey="repeatRate"
                  name="Repeat Complaint %"
                  fill="#DC4545"
                  radius={[3, 3, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <h3 className="font-display text-sm font-semibold text-slate-900">
            Average Resolution Time (Hours)
          </h3>
          <p className="text-xs text-slate-500 mt-0.5 mb-4">
            Mean turnaround time for confirmed closed tickets
          </p>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 8, right: 12, left: -16, bottom: 16 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis
                  dataKey="dept"
                  tick={{ fontSize: 10, fill: "#475569" }}
                  interval={0}
                  angle={-12}
                  textAnchor="end"
                />
                <YAxis
                  tick={{ fontSize: 11, fill: "#64748B" }}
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
                <Bar
                  dataKey="avgHours"
                  name="Avg Resolution (hrs)"
                  fill="#2457D6"
                  radius={[3, 3, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Detailed Comparison Table */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200">
          <h3 className="font-display text-sm font-semibold text-slate-900">
            Department Performance Scorecard
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600 uppercase tracking-wider">
                <th className="py-2.5 px-4">Department</th>
                <th className="py-2.5 px-4 text-right">Total</th>
                <th className="py-2.5 px-4 text-right">Resolved</th>
                <th className="py-2.5 px-4 text-right">Pending</th>
                <th className="py-2.5 px-4 text-right">Reopened</th>
                <th className="py-2.5 px-4 text-right">Avg Time</th>
                <th className="py-2.5 px-4 text-right">Repeat Rate</th>
                <th className="py-2.5 px-4 text-right">SLA Violations</th>
                <th className="py-2.5 px-4 text-right">Systemic Clusters</th>
                <th className="py-2.5 px-4">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((r) => (
                <tr key={r.department} className="hover:bg-slate-50">
                  <td className="py-3 px-4 font-semibold text-slate-900 whitespace-nowrap">
                    {r.department}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700">
                    {r.total}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-[#13B8A6] font-medium">
                    {r.resolved}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700">
                    {r.pending}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-[#DC4545] font-medium">
                    {r.reopened}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700">
                    {r.avgResolutionHours}h
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-slate-900">
                    {r.repeatRate}%
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-amber-700 font-medium">
                    {r.slaViolations}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700">
                    {r.systemicFailureCount}
                  </td>
                  <td className="py-3 px-4 whitespace-nowrap">
                    <span
                      className={`text-xs font-semibold ${
                        r.trendLabel === "Critical"
                          ? "text-[#DC4545]"
                          : r.trendLabel === "Watch"
                          ? "text-amber-700"
                          : "text-[#13B8A6]"
                      }`}
                    >
                      {r.trendLabel}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
