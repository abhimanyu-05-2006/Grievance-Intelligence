import { useMemo, useState } from "react";
import {
  ChevronDown,
  ChevronUp,
  Cpu,
  GitMerge,
  MapPin,
  Repeat,
  ShieldCheck,
} from "lucide-react";
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis } from "recharts";
import { findSimilarGrievances } from "../services/similarityEngine";
import type {
  Grievance,
  PreventiveActionPlan,
  RepeatCluster,
} from "../types/grievance";
import { RiskLevelText, StatusIndicator } from "../components/StatusText";

interface RepeatIntelligenceViewProps {
  grievances: Grievance[];
  clusters: RepeatCluster[];
  highlightedClusterId: string | null;
  onAnalyzeCluster: (clusterId: string) => void;
  onInspectGrievance: (grievanceId: string) => void;
  onCreatePlanFromCluster: (plan: PreventiveActionPlan) => void;
}

export function RepeatIntelligenceView({
  grievances,
  clusters,
  highlightedClusterId,
  onAnalyzeCluster,
  onInspectGrievance,
  onCreatePlanFromCluster,
}: RepeatIntelligenceViewProps) {
  const [expandedId, setExpandedId] = useState<string | null>(
    highlightedClusterId ?? clusters[0]?.id ?? null
  );
  const [probeTicketId, setProbeTicketId] = useState<string>(grievances[0]?.id ?? "");

  const probeTarget = useMemo(
    () => grievances.find((g) => g.id === probeTicketId) ?? grievances[0],
    [grievances, probeTicketId]
  );

  const probeMatches = useMemo(() => {
    if (!probeTarget) return [];
    return findSimilarGrievances(probeTarget, grievances, 0.22, 6);
  }, [probeTarget, grievances]);

  const handleCreatePlan = (c: RepeatCluster) => {
    const planSuffix =
      typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
        ? crypto.randomUUID().slice(0, 6).toUpperCase()
        : String(Date.now()).slice(-6);

    const plan: PreventiveActionPlan = {
      id: `ACT-2026-${planSuffix}`,
      problemTitle: c.title,
      location: c.location,
      category: c.category,
      supportingComplaintIds: c.complaintIds,
      supportingEvidence: `${c.complaints.length} linked complaints in ${c.location} over ${c.periodLabel}; mean recurrence gap ${c.meanGapDays} days; ${Math.round(c.reopenedRatio * 100)}% reopened.`,
      rootCauseHypothesis: c.commonRootCause,
      rootCauseType: c.rootCauseType,
      recommendedIntervention: c.recommendedIntervention,
      steps: [
        {
          id: "step-1",
          label: `Conduct joint field engineering inspection in ${c.location}`,
          completed: false,
        },
        {
          id: "step-2",
          label: `Isolate and remediate underlying ${c.rootCauseType.toLowerCase()} defect`,
          completed: false,
        },
        {
          id: "step-3",
          label: c.recommendedIntervention,
          completed: false,
        },
        {
          id: "step-4",
          label: "Monitor localized repeat complaints for 30 days post-execution",
          completed: false,
        },
      ],
      responsibleDepartment: c.department,
      priority: c.riskLevel === "Critical" ? "Critical" : "High",
      suggestedDeadline: "2026-12-20",
      expectedOutcome: `Reduce ${c.location} ${c.category.toLowerCase()} repeat rate below 10%.`,
      verificationMethod: "Field audit verification + 30-day zero-recurrence confirmation.",
      status: "Proposed",
      createdAt: "2026-11-30",
      updatedAt: "2026-11-30",
      baselineWeeklyComplaints: Number((c.complaints.length / 4).toFixed(1)),
      postInterventionWeeklyComplaints: 0.4,
    };
    onCreatePlanFromCluster(plan);
  };

  return (
    <div className="space-y-6">
      {/* Header Summary Strip */}
      <div className="bg-white border border-slate-200 rounded-lg p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-base font-semibold text-slate-900">
            Recurring Complaint Clusters & Risk Scoring
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            NLP synonym clustering + spatial proximity + recurrence cadence scoring across {grievances.length} Bhopal grievances.
          </p>
        </div>
        <div className="flex items-center gap-6 text-xs shrink-0">
          <div>
            <span className="text-slate-500 block">Active Clusters</span>
            <span className="font-display text-lg font-bold text-slate-900 tabular-nums">
              {clusters.length}
            </span>
          </div>
          <div>
            <span className="text-slate-500 block">Critical / High Risk</span>
            <span className="font-display text-lg font-bold text-[#DC4545] tabular-nums">
              {clusters.filter((c) => c.riskLevel === "Critical" || c.riskLevel === "High").length}
            </span>
          </div>
          <div>
            <span className="text-slate-500 block">Clustered Tickets</span>
            <span className="font-display text-lg font-bold text-[#2457D6] tabular-nums">
              {clusters.reduce((sum, c) => sum + c.complaints.length, 0)}
            </span>
          </div>
        </div>
      </div>

      {/* Cluster Cards */}
      <div className="space-y-4">
        {clusters.map((cluster) => {
          const isExpanded = expandedId === cluster.id;
          return (
            <div
              key={cluster.id}
              className="bg-white border border-slate-200 rounded-lg overflow-hidden"
            >
              <div className="p-5">
                <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                  <div className="space-y-2 flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <span className="font-mono font-semibold text-[#2457D6]">
                        {cluster.id}
                      </span>
                      <span>·</span>
                      <span className="inline-flex items-center gap-1 text-slate-700 font-medium">
                        <MapPin className="h-3 w-3" />
                        {cluster.location}
                      </span>
                      <span>·</span>
                      <span>{cluster.department}</span>
                      <span>·</span>
                      <span>{cluster.periodLabel}</span>
                    </div>

                    <h3 className="font-display text-base font-semibold text-slate-900">
                      {cluster.title}
                    </h3>

                    <p className="text-xs text-slate-700 leading-relaxed">
                      <strong className="text-slate-900">Suspected Root Cause:</strong>{" "}
                      {cluster.commonRootCause}
                    </p>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      <strong className="text-slate-800">Recommended Intervention:</strong>{" "}
                      {cluster.recommendedIntervention}
                    </p>
                  </div>

                  {/* Risk Score + Mini Recurrence Timeline */}
                  <div className="flex flex-col sm:flex-row lg:flex-col items-stretch sm:items-center lg:items-end gap-4 shrink-0">
                    <div className="flex items-center gap-4 bg-[#F5F7FA] border border-slate-200 rounded-md px-4 py-2.5">
                      <div>
                        <div className="text-[11px] text-slate-500">Repeat Risk Score</div>
                        <div className="flex items-baseline gap-2 mt-0.5">
                          <span className="font-mono text-xl font-bold text-slate-900 tabular-nums">
                            {cluster.riskScore}
                          </span>
                          <span className="text-[11px] text-slate-400 font-mono">/100</span>
                          <RiskLevelText level={cluster.riskLevel} />
                        </div>
                      </div>
                      <div className="h-8 w-px bg-slate-200" />
                      <div>
                        <div className="text-[11px] text-slate-500">Linked</div>
                        <div className="font-mono text-base font-bold text-[#2457D6] tabular-nums">
                          {cluster.complaints.length} tickets
                        </div>
                      </div>
                      <div className="h-8 w-px bg-slate-200 hidden sm:block" />
                      <div className="hidden sm:block">
                        <div className="text-[11px] text-slate-500">Mean Gap</div>
                        <div className="font-mono text-base font-semibold text-slate-800 tabular-nums">
                          {cluster.meanGapDays}d
                        </div>
                      </div>
                    </div>

                    <div className="w-full sm:w-48 h-16">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={cluster.timelineCounts}>
                          <XAxis
                            dataKey="label"
                            hide
                          />
                          <Tooltip
                            contentStyle={{
                              fontSize: "11px",
                              borderRadius: "6px",
                              borderColor: "#E2E8F0",
                            }}
                          />
                          <Bar
                            dataKey="count"
                            name="Complaints"
                            fill={
                              cluster.riskLevel === "Critical"
                                ? "#DC4545"
                                : cluster.riskLevel === "High"
                                ? "#F59E0B"
                                : "#2457D6"
                            }
                            radius={[2, 2, 0, 0]}
                          />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                </div>

                {/* Action Footer */}
                <div className="mt-4 pt-3.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() =>
                      setExpandedId((prev) => (prev === cluster.id ? null : cluster.id))
                    }
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 hover:text-slate-900"
                  >
                    {isExpanded ? (
                      <>
                        <ChevronUp className="h-4 w-4" />
                        <span>Hide {cluster.complaints.length} Linked Complaints</span>
                      </>
                    ) : (
                      <>
                        <ChevronDown className="h-4 w-4" />
                        <span>Inspect {cluster.complaints.length} Linked Complaints</span>
                      </>
                    )}
                  </button>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onAnalyzeCluster(cluster.id)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#2457D6] border border-[#2457D6]/30 rounded-md hover:bg-[#2457D6]/5 transition-colors whitespace-nowrap"
                    >
                      <Cpu className="h-3.5 w-3.5" />
                      <span>Analyze Cluster with Gemini AI</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleCreatePlan(cluster)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-[#13B8A6] rounded-md hover:bg-[#0F9D8D] transition-colors whitespace-nowrap"
                    >
                      <ShieldCheck className="h-3.5 w-3.5" />
                      <span>Create Preventive Plan</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Expanded Cluster Linked Grievances */}
              {isExpanded && (
                <div className="bg-[#F5F7FA] border-t border-slate-200 px-5 py-3.5">
                  <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-2">
                    Chronological Recurrence Timeline ({cluster.complaints.length} Tickets)
                  </div>
                  <div className="overflow-x-auto bg-white border border-slate-200 rounded-md">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="border-b border-slate-200 bg-slate-50 text-[11px] text-slate-600">
                          <th className="py-2 px-3">ID</th>
                          <th className="py-2 px-3">Date</th>
                          <th className="py-2 px-3">Address</th>
                          <th className="py-2 px-3">Description</th>
                          <th className="py-2 px-3">Prior Ref</th>
                          <th className="py-2 px-3">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {cluster.complaints.map((c) => (
                          <tr
                            key={c.id}
                            onClick={() => onInspectGrievance(c.id)}
                            className="hover:bg-slate-50 cursor-pointer"
                          >
                            <td className="py-2 px-3 font-mono font-medium text-[#2457D6] whitespace-nowrap">
                              {c.id}
                            </td>
                            <td className="py-2 px-3 font-mono text-slate-500 tabular-nums whitespace-nowrap">
                              {c.submittedAt}
                            </td>
                            <td className="py-2 px-3 text-slate-700 whitespace-nowrap">
                              {c.addressDetail}
                            </td>
                            <td className="py-2 px-3 text-slate-600 max-w-md truncate">
                              {c.description}
                            </td>
                            <td className="py-2 px-3 font-mono text-slate-500 whitespace-nowrap">
                              {c.previousComplaintRef ?? "—"}
                            </td>
                            <td className="py-2 px-3 whitespace-nowrap">
                              <StatusIndicator status={c.status} />
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Interactive Similarity Detection Probe */}
      <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <GitMerge className="h-4 w-4 text-[#2457D6]" />
            <div>
              <h3 className="font-display text-sm font-semibold text-slate-900">
                Semantic & Spatial Similarity Explorer
              </h3>
              <p className="text-xs text-slate-500">
                Inspect how the similarity engine scores non-identical descriptions using synonym normalization and spatial proximity.
              </p>
            </div>
          </div>

          <select
            aria-label="Select grievance for similarity probe"
            value={probeTicketId}
            onChange={(e) => setProbeTicketId(e.target.value)}
            className="h-9 px-3 text-xs bg-[#F5F7FA] border border-slate-200 rounded-md max-w-sm"
          >
            {grievances.map((g) => (
              <option key={g.id} value={g.id}>
                {g.id} · {g.location} · {g.subcategory}
              </option>
            ))}
          </select>
        </div>

        {probeTarget && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {probeMatches.length === 0 ? (
              <div className="col-span-full text-xs text-slate-500 py-4">
                No similar grievances crossed the similarity threshold for this ticket.
              </div>
            ) : (
              probeMatches.map(({ grievance: match, score }) => (
                <button
                  key={match.id}
                  type="button"
                  onClick={() => onInspectGrievance(match.id)}
                  className="text-left p-3.5 rounded-md border border-slate-200 hover:border-[#2457D6] bg-[#F5F7FA]/60 transition-colors space-y-1.5"
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-mono font-semibold text-[#2457D6]">
                      {match.id}
                    </span>
                    <span className="inline-flex items-center gap-1 font-mono font-semibold text-teal-700 tabular-nums">
                      <Repeat className="h-3 w-3" />
                      {Math.round(score * 100)}% match
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-600 font-medium">
                    {match.location} · {match.subcategory}
                  </div>
                  <p className="text-xs text-slate-700 line-clamp-2">
                    {match.description}
                  </p>
                </button>
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );
}
