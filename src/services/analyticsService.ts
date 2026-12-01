import type {
  BhopalLocality,
  DateRangeFilter,
  DepartmentName,
  Grievance,
  GrievanceCategory,
  PreventiveActionPlan,
  RepeatCluster,
} from "../types/grievance";
import { BHOPAL_LOCALITIES } from "../data/mockGrievances";

export const DEPARTMENTS: DepartmentName[] = [
  "Municipal Corporation",
  "Water Supply",
  "Electricity",
  "Public Health",
  "Roads & Infrastructure",
  "Sanitation",
];

export const CATEGORIES: GrievanceCategory[] = [
  "Water Supply",
  "Road Damage",
  "Electricity",
  "Sanitation",
  "Public Services",
  "Other",
];

export function filterGrievancesByDateRange(
  grievances: Grievance[],
  range: DateRangeFilter
): Grievance[] {
  if (range === "all") return grievances;
  const days = range === "7d" ? 7 : range === "30d" ? 30 : 90;
  const refTime = new Date("2026-11-30T23:59:59Z").getTime();
  const cutoff = refTime - days * 24 * 60 * 60 * 1000;
  return grievances.filter((g) => new Date(g.submittedAt).getTime() >= cutoff);
}

export interface OverviewMetrics {
  total: number;
  resolved: number;
  pending: number;
  inProgress: number;
  reopened: number;
  repeatComplaintRate: number; // %
  avgResolutionHours: number;
  highRiskSystemicCount: number;
}

export function computeOverviewMetrics(
  grievances: Grievance[],
  clusters: RepeatCluster[]
): OverviewMetrics {
  const total = grievances.length;
  const resolved = grievances.filter((g) => g.status === "Resolved").length;
  const pending = grievances.filter(
    (g) => g.status === "Pending" || g.status === "In Progress" || g.status === "Reopened"
  ).length;
  const inProgress = grievances.filter((g) => g.status === "In Progress").length;
  const reopened = grievances.filter((g) => g.status === "Reopened").length;

  const clusteredIds = new Set<string>();
  clusters.forEach((c) => c.complaintIds.forEach((id) => clusteredIds.add(id)));

  const repeatCount = grievances.filter(
    (g) => Boolean(g.previousComplaintRef) || g.status === "Reopened" || clusteredIds.has(g.id)
  ).length;
  const repeatComplaintRate = total > 0 ? Math.round((repeatCount / total) * 100) : 0;

  const resolvedWithHours = grievances.filter(
    (g) => typeof g.resolutionHours === "number" && g.resolutionHours > 0
  );
  const avgResolutionHours =
    resolvedWithHours.length > 0
      ? Math.round(
          resolvedWithHours.reduce((sum, g) => sum + (g.resolutionHours ?? 0), 0) /
            resolvedWithHours.length
        )
      : 48;

  const highRiskSystemicCount = clusters.filter(
    (c) => c.riskLevel === "Critical" || c.riskLevel === "High"
  ).length;

  return {
    total,
    resolved,
    pending,
    inProgress,
    reopened,
    repeatComplaintRate,
    avgResolutionHours,
    highRiskSystemicCount,
  };
}

export function compute30DayTrend(grievances: Grievance[]) {
  const days: { date: string; label: string; received: number; resolved: number }[] = [];
  const start = new Date("2026-11-01T00:00:00Z");

  for (let i = 0; i < 30; i++) {
    const d = new Date(start.getTime() + i * 24 * 60 * 60 * 1000);
    const iso = d.toISOString().slice(0, 10);
    const label = d.toLocaleDateString("en-IN", { month: "short", day: "numeric" });
    const received = grievances.filter((g) => g.submittedAt === iso).length;
    const resolved = grievances.filter(
      (g) => g.status === "Resolved" && g.resolvedAt === iso
    ).length;
    days.push({ date: iso, label, received, resolved });
  }
  return days;
}

export interface DepartmentPerformanceRow {
  department: DepartmentName;
  total: number;
  resolved: number;
  pending: number;
  reopened: number;
  avgResolutionHours: number;
  repeatRate: number;
  slaViolations: number;
  slaComplianceRate: number;
  systemicFailureCount: number;
  trendLabel: "Improving" | "Watch" | "Critical";
}

export function computeDepartmentPerformance(
  grievances: Grievance[],
  clusters: RepeatCluster[]
): DepartmentPerformanceRow[] {
  return DEPARTMENTS.map((dept) => {
    const items = grievances.filter((g) => g.department === dept);
    const total = items.length;
    const resolved = items.filter((g) => g.status === "Resolved").length;
    const reopened = items.filter((g) => g.status === "Reopened").length;
    const pending = items.filter((g) => g.status !== "Resolved").length;

    const withHours = items.filter((g) => typeof g.resolutionHours === "number");
    const avgResolutionHours =
      withHours.length > 0
        ? Math.round(
            withHours.reduce((acc, g) => acc + (g.resolutionHours ?? 0), 0) / withHours.length
          )
        : 0;

    const repeatCount = items.filter(
      (g) => Boolean(g.previousComplaintRef) || g.status === "Reopened"
    ).length;
    const repeatRate = total > 0 ? Math.round((repeatCount / total) * 100) : 0;

    const refNow = new Date("2026-11-30T23:59:59Z").getTime();
    const slaViolations = items.filter((g) => {
      if (g.status === "Resolved" && g.resolutionHours) {
        return g.resolutionHours > g.slaHours;
      }
      if (g.status !== "Resolved") {
        const ageHours = (refNow - new Date(g.submittedAt).getTime()) / (1000 * 60 * 60);
        return ageHours > g.slaHours;
      }
      return false;
    }).length;

    const slaComplianceRate =
      total > 0 ? Math.max(0, Math.round(((total - slaViolations) / total) * 100)) : 100;

    const systemicFailureCount = clusters.filter(
      (c) => c.department === dept && (c.riskLevel === "Critical" || c.riskLevel === "High")
    ).length;

    const trendLabel: DepartmentPerformanceRow["trendLabel"] =
      repeatRate >= 45 || systemicFailureCount >= 1 && slaComplianceRate < 65
        ? "Critical"
        : repeatRate >= 25 || slaViolations >= 2
        ? "Watch"
        : "Improving";

    return {
      department: dept,
      total,
      resolved,
      pending,
      reopened,
      avgResolutionHours,
      repeatRate,
      slaViolations,
      slaComplianceRate,
      systemicFailureCount,
      trendLabel,
    };
  });
}

export interface LocalityGeoSummary {
  locality: BhopalLocality;
  ward: string;
  zone: string;
  lat: number;
  lng: number;
  totalComplaints: number;
  unresolvedCount: number;
  repeatPercentage: number;
  riskTier: "critical" | "high" | "moderate" | "resolved";
  dominantCategory: GrievanceCategory;
  assignedDepartment: DepartmentName;
  mostCommonRootCause: string;
  categoryBreakdown: { category: string; count: number }[];
  complaints: Grievance[];
}

export function computeLocalityGeoSummaries(
  grievances: Grievance[],
  clusters: RepeatCluster[]
): LocalityGeoSummary[] {
  return (Object.keys(BHOPAL_LOCALITIES) as BhopalLocality[]).map((locality) => {
    const meta = BHOPAL_LOCALITIES[locality];
    const items = grievances.filter((g) => g.location === locality);
    const total = items.length;
    const unresolved = items.filter((g) => g.status !== "Resolved").length;
    const repeatCount = items.filter(
      (g) => Boolean(g.previousComplaintRef) || g.status === "Reopened"
    ).length;
    const repeatPercentage = total > 0 ? Math.round((repeatCount / total) * 100) : 0;

    const catCounts = new Map<GrievanceCategory, number>();
    const deptCounts = new Map<DepartmentName, number>();
    for (const item of items) {
      catCounts.set(item.category, (catCounts.get(item.category) ?? 0) + 1);
      deptCounts.set(item.department, (deptCounts.get(item.department) ?? 0) + 1);
    }

    const sortedCats = Array.from(catCounts.entries()).sort((a, b) => b[1] - a[1]);
    const sortedDepts = Array.from(deptCounts.entries()).sort((a, b) => b[1] - a[1]);

    const matchingCluster = clusters.find((c) => c.location === locality);
    const mostCommonRootCause =
      matchingCluster?.commonRootCause ??
      items.find((i) => i.suspectedRootCause)?.suspectedRootCause ??
      "Isolated service requests with no dominant systemic failure.";

    let riskTier: LocalityGeoSummary["riskTier"] = "resolved";
    if (unresolved === 0 && total > 0) {
      riskTier = "resolved";
    } else if (
      matchingCluster?.riskLevel === "Critical" ||
      (total >= 7 && repeatPercentage >= 45)
    ) {
      riskTier = "critical";
    } else if (matchingCluster?.riskLevel === "High" || unresolved >= 4) {
      riskTier = "high";
    } else if (unresolved >= 1) {
      riskTier = "moderate";
    }

    return {
      locality,
      ward: meta.ward,
      zone: meta.zone,
      lat: meta.lat,
      lng: meta.lng,
      totalComplaints: total,
      unresolvedCount: unresolved,
      repeatPercentage,
      riskTier,
      dominantCategory: sortedCats[0]?.[0] ?? "Public Services",
      assignedDepartment: sortedDepts[0]?.[0] ?? "Municipal Corporation",
      mostCommonRootCause,
      categoryBreakdown: sortedCats.map(([category, count]) => ({ category, count })),
      complaints: items,
    };
  });
}

export function computeBeforeAfterRecurrenceData(plans: PreventiveActionPlan[]) {
  const weeks = [
    "Week -4",
    "Week -3",
    "Week -2",
    "Week -1",
    "Intervention",
    "Week +1",
    "Week +2",
    "Week +3",
    "Week +4",
  ];
  const baseSum = plans.reduce((s, p) => s + p.baselineWeeklyComplaints, 0) || 6.3;
  const postSum = plans.reduce((s, p) => s + p.postInterventionWeeklyComplaints, 0) || 2.7;

  const multipliers = [0.88, 0.96, 1.05, 1.12, 1.0, 0.72, 0.56, 0.44, 0.35];
  return weeks.map((week, idx) => {
    const projectedWithoutAction = Number((baseSum * (1 + idx * 0.04)).toFixed(1));
    const observedWithPrevention =
      idx <= 4
        ? Number((baseSum * multipliers[idx]).toFixed(1))
        : Number(
            Math.max(0.5, postSum * (1 - (idx - 5) * 0.14)).toFixed(1)
          );
    return {
      week,
      withoutPrevention: projectedWithoutAction,
      withPrevention: observedWithPrevention,
    };
  });
}

export function exportGrievancesToCsv(grievances: Grievance[], filename: string) {
  const headers = [
    "Complaint ID",
    "Citizen Name",
    "Category",
    "Subcategory",
    "Location",
    "Ward",
    "Department",
    "Submitted Date",
    "Priority",
    "Status",
    "Previous Ref",
    "Suspected Root Cause",
    "Description",
    "Resolution Details",
  ];

  const escapeCell = (val: string | undefined) => {
    const raw = val ?? "";
    const neutralized = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
    const str = neutralized.replace(/"/g, '""');
    return `"${str}"`;
  };

  const rows = grievances.map((g) =>
    [
      g.id,
      g.citizenName,
      g.category,
      g.subcategory,
      g.location,
      g.ward,
      g.department,
      g.submittedAt,
      g.priority,
      g.status,
      g.previousComplaintRef ?? "",
      g.suspectedRootCause ?? "",
      g.description,
      g.resolutionDetails ?? "",
    ]
      .map(escapeCell)
      .join(",")
  );

  const csvContent = "\uFEFF" + [headers.map(escapeCell).join(","), ...rows].join("\r\n");
  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
