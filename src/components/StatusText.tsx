import type {
  ActionPlanStatus,
  GrievancePriority,
  GrievanceStatus,
  RepeatCluster,
} from "../types/grievance";

export function StatusIndicator({ status }: { status: GrievanceStatus }) {
  const styles: Record<GrievanceStatus, { dot: string; text: string }> = {
    Resolved: { dot: "bg-[#13B8A6]", text: "text-teal-800" },
    "In Progress": { dot: "bg-[#2457D6]", text: "text-blue-800" },
    Pending: { dot: "bg-[#F59E0B]", text: "text-amber-800" },
    Reopened: { dot: "bg-[#DC4545]", text: "text-red-700" },
  };
  const s = styles[status];
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap ${s.text}`}>
      <span className={`h-2 w-2 rounded-xs shrink-0 ${s.dot}`} aria-hidden="true" />
      <span>{status}</span>
    </span>
  );
}

export function PriorityIndicator({ priority }: { priority: GrievancePriority }) {
  const styles: Record<GrievancePriority, { bar: string; text: string }> = {
    Critical: { bar: "bg-[#DC4545]", text: "text-red-700 font-semibold" },
    High: { bar: "bg-[#F59E0B]", text: "text-amber-800 font-medium" },
    Medium: { bar: "bg-[#2457D6]", text: "text-slate-700 font-medium" },
    Low: { bar: "bg-slate-400", text: "text-slate-600" },
  };
  const s = styles[priority];
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs whitespace-nowrap ${s.text}`}>
      <span className={`h-2.5 w-1 rounded-xs shrink-0 ${s.bar}`} aria-hidden="true" />
      <span>{priority}</span>
    </span>
  );
}

export function RiskLevelText({ level }: { level: RepeatCluster["riskLevel"] | "Low" | "Medium" | "High" }) {
  const map: Record<string, string> = {
    Critical: "text-[#DC4545] font-semibold",
    High: "text-amber-700 font-semibold",
    Moderate: "text-[#2457D6] font-medium",
    Medium: "text-[#2457D6] font-medium",
    Low: "text-teal-700 font-medium",
  };
  return <span className={`text-xs uppercase tracking-wider ${map[level] ?? "text-slate-700"}`}>{level}</span>;
}

export function PlanStatusText({ status }: { status: ActionPlanStatus }) {
  const styles: Record<ActionPlanStatus, { dot: string; text: string }> = {
    Proposed: { dot: "bg-slate-400", text: "text-slate-700" },
    "Field Inspection": { dot: "bg-[#F59E0B]", text: "text-amber-800" },
    "In Execution": { dot: "bg-[#2457D6]", text: "text-blue-800" },
    "Monitoring (30-Day)": { dot: "bg-[#13B8A6]", text: "text-teal-800" },
    "Verified & Closed": { dot: "bg-emerald-600", text: "text-emerald-800" },
  };
  const s = styles[status];
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap ${s.text}`}>
      <span className={`h-2 w-2 rounded-xs shrink-0 ${s.dot}`} aria-hidden="true" />
      <span>{status}</span>
    </span>
  );
}
