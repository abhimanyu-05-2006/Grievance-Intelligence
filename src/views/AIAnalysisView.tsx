import { useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Cpu,
  FileSearch,
  GitMerge,
  Loader2,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Wrench,
} from "lucide-react";
import {
  analyzeWithGeminiAPI,
  runDeterministicFallbackAnalysis,
} from "../services/aiService";
import type {
  Grievance,
  PreventiveActionPlan,
  RepeatCluster,
  StoredAIAnalysis,
} from "../types/grievance";
import { PriorityIndicator, RiskLevelText } from "../components/StatusText";

interface AIAnalysisViewProps {
  grievances: Grievance[];
  clusters: RepeatCluster[];
  selectedTargetId: string;
  selectedTargetType: "grievance" | "cluster";
  onSelectTarget: (id: string, type: "grievance" | "cluster") => void;
  cachedAnalyses: Record<string, StoredAIAnalysis>;
  onSaveAnalysis: (analysis: StoredAIAnalysis) => void;
  onCreatePreventivePlan: (plan: PreventiveActionPlan) => void;
  onInspectGrievance: (grievanceId: string) => void;
  geminiConfigured: boolean;
  preferOfflineFallback: boolean;
}

export function AIAnalysisView({
  grievances,
  clusters,
  selectedTargetId,
  selectedTargetType,
  onSelectTarget,
  cachedAnalyses,
  onSaveAnalysis,
  onCreatePreventivePlan,
  onInspectGrievance,
  geminiConfigured,
  preferOfflineFallback,
}: AIAnalysisViewProps) {
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [planCreatedToast, setPlanCreatedToast] = useState<string | null>(null);

  const selectedGrievance = useMemo(
    () =>
      selectedTargetType === "grievance"
        ? grievances.find((g) => g.id === selectedTargetId) ?? grievances[0]
        : null,
    [grievances, selectedTargetId, selectedTargetType]
  );

  const selectedCluster = useMemo(
    () =>
      selectedTargetType === "cluster"
        ? clusters.find((c) => c.id === selectedTargetId) ?? clusters[0]
        : null,
    [clusters, selectedTargetId, selectedTargetType]
  );

  const activeTarget = selectedTargetType === "cluster" ? selectedCluster : selectedGrievance;
  const activeAnalysis = activeTarget ? cachedAnalyses[activeTarget.id] : undefined;

  useEffect(() => {
    setErrorMsg(null);
    setPlanCreatedToast(null);
  }, [selectedTargetId, selectedTargetType]);

  const handleRunGemini = async () => {
    if (!activeTarget) return;
    setErrorMsg(null);
    setPlanCreatedToast(null);

    if (preferOfflineFallback) {
      const fallback = runDeterministicFallbackAnalysis(
        activeTarget,
        grievances,
        selectedTargetType === "cluster"
      );
      onSaveAnalysis(fallback);
      return;
    }

    setLoading(true);
    const res = await analyzeWithGeminiAPI(
      activeTarget,
      grievances,
      selectedTargetType === "cluster"
    );
    setLoading(false);

    if (res.ok) {
      onSaveAnalysis(res.data);
    } else {
      setErrorMsg(res.error);
    }
  };

  const handleRunFallbackDemo = () => {
    if (!activeTarget) return;
    setErrorMsg(null);
    const fallback = runDeterministicFallbackAnalysis(
      activeTarget,
      grievances,
      selectedTargetType === "cluster"
    );
    onSaveAnalysis(fallback);
  };

  const handleGeneratePlanFromAnalysis = () => {
    if (!activeAnalysis || !activeTarget) return;
    const res = activeAnalysis.result;
    const primary =
      selectedTargetType === "cluster"
        ? (activeTarget as RepeatCluster).complaints[0]
        : (activeTarget as Grievance);

    const supportingIds = Array.from(
      new Set([primary.id, ...res.similar_complaints])
    ).filter((id) => grievances.some((g) => g.id === id));

    const planSuffix =
      typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
        ? crypto.randomUUID().slice(0, 6).toUpperCase()
        : String(Date.now()).slice(-6);

    const newPlan: PreventiveActionPlan = {
      id: `ACT-2026-${planSuffix}`,
      problemTitle: `${res.category}: ${primary.location} Systemic Recurrence`,
      location: primary.location,
      category: (primary.category),
      supportingComplaintIds: supportingIds,
      supportingEvidence: res.evidence.join(" "),
      rootCauseHypothesis: res.root_cause,
      rootCauseType: res.root_cause_type,
      recommendedIntervention: res.preventive_actions[0] ?? res.root_cause,
      steps: [
        ...res.corrective_actions.slice(0, 1).map((act, i) => ({
          id: `st-c-${i}`,
          label: `Immediate relief: ${act}`,
          completed: false,
        })),
        ...res.preventive_actions.map((act, i) => ({
          id: `st-p-${i}`,
          label: act,
          completed: false,
        })),
        {
          id: "st-verify-30",
          label: "Monitor localized repeat complaints for 30 days post-intervention",
          completed: false,
        },
      ],
      responsibleDepartment: primary.department,
      priority: res.severity,
      suggestedDeadline: "2026-12-22",
      expectedOutcome: `Reduce ${primary.location} ${res.category.toLowerCase()} repeat rate below 10%.`,
      verificationMethod:
        "Field engineering sign-off + 30-day post-intervention complaint count audit.",
      status: "Proposed",
      createdAt: "2026-11-30",
      updatedAt: "2026-11-30",
      baselineWeeklyComplaints: Math.max(1.2, Number((supportingIds.length / 4).toFixed(1))),
      postInterventionWeeklyComplaints: 0.5,
    };

    onCreatePreventivePlan(newPlan);
    setPlanCreatedToast(`Created Preventive Action Plan ${newPlan.id} in Action Center.`);
  };

  const linkedGrievances = useMemo(() => {
    if (!activeAnalysis) return [];
    const ids = new Set(activeAnalysis.result.similar_complaints);
    return grievances.filter((g) => ids.has(g.id));
  }, [activeAnalysis, grievances]);

  return (
    <div className="space-y-5">
      {/* Selector & Execution Bar */}
      <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900">
              AI Root-Cause & Systemic Pattern Studio
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Select a citizen grievance or recurring cluster to extract underlying root causes, detect linked complaints, and generate preventive interventions.
            </p>
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-md self-start shrink-0">
            <button
              type="button"
              onClick={() => {
                const firstId = grievances[0]?.id ?? "";
                onSelectTarget(firstId, "grievance");
              }}
              className={`px-3 py-1.5 text-xs font-medium rounded transition-colors ${
                selectedTargetType === "grievance"
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Single Grievance
            </button>
            <button
              type="button"
              onClick={() => {
                const firstClusterId = clusters[0]?.id ?? "";
                onSelectTarget(firstClusterId, "cluster");
              }}
              className={`px-3 py-1.5 text-xs font-medium rounded transition-colors ${
                selectedTargetType === "cluster"
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Repeat Cluster ({clusters.length})
            </button>
          </div>
        </div>

        <div className="flex flex-col md:flex-row items-stretch md:items-center gap-3 pt-2 border-t border-slate-100">
          <div className="flex-1">
            {selectedTargetType === "grievance" ? (
              <select
                aria-label="Select grievance for AI analysis"
                value={selectedGrievance?.id ?? ""}
                onChange={(e) => onSelectTarget(e.target.value, "grievance")}
                className="w-full h-10 px-3 text-xs bg-[#F5F7FA] border border-slate-200 rounded-md text-slate-900"
              >
                {grievances.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.id} · {g.location} · {g.category} ({g.status}) — {g.description.slice(0, 80)}...
                  </option>
                ))}
              </select>
            ) : (
              <select
                aria-label="Select repeat cluster for AI analysis"
                value={selectedCluster?.id ?? ""}
                onChange={(e) => onSelectTarget(e.target.value, "cluster")}
                className="w-full h-10 px-3 text-xs bg-[#F5F7FA] border border-slate-200 rounded-md text-slate-900"
              >
                {clusters.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title} — {c.complaints.length} complaints (Risk {c.riskScore}/100 · {c.riskLevel})
                  </option>
                ))}
              </select>
            )}
          </div>

          <button
            type="button"
            disabled={loading || !activeTarget}
            onClick={handleRunGemini}
            className="inline-flex items-center justify-center gap-2 px-5 h-10 text-xs font-semibold text-white bg-[#2457D6] rounded-md hover:bg-[#1D46B0] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
          >
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Analyzing with Gemini...</span>
              </>
            ) : activeAnalysis ? (
              <>
                <RefreshCw className="h-3.5 w-3.5" />
                <span>
                  {preferOfflineFallback
                    ? "Re-run Fallback Analysis"
                    : "Re-analyze with Gemini AI"}
                </span>
              </>
            ) : (
              <>
                <Cpu className="h-4 w-4" />
                <span>
                  {preferOfflineFallback
                    ? "Run Offline Fallback Analysis"
                    : "Analyze with Gemini AI"}
                </span>
              </>
            )}
          </button>
        </div>

        {/* Selected Subject Preview */}
        {selectedGrievance && (
          <div className="bg-[#F5F7FA] border border-slate-200 rounded-md p-3.5 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-slate-600">
                <span className="font-mono font-semibold text-[#2457D6]">
                  {selectedGrievance.id}
                </span>
                <span>·</span>
                <span className="font-medium text-slate-900">
                  {selectedGrievance.location} ({selectedGrievance.addressDetail})
                </span>
                <span>·</span>
                <span className="font-mono tabular-nums">{selectedGrievance.submittedAt}</span>
              </div>
              <p className="text-slate-800">{selectedGrievance.description}</p>
            </div>
            <div className="shrink-0">
              <PriorityIndicator priority={selectedGrievance.priority} />
            </div>
          </div>
        )}

        {selectedCluster && (
          <div className="bg-[#F5F7FA] border border-slate-200 rounded-md p-3.5 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-slate-600">
                <span className="font-mono font-semibold text-[#2457D6]">
                  {selectedCluster.id}
                </span>
                <span>·</span>
                <span className="font-medium text-slate-900">{selectedCluster.location}</span>
                <span>·</span>
                <span className="tabular-nums">
                  {selectedCluster.complaints.length} clustered grievances ({selectedCluster.periodLabel})
                </span>
              </div>
              <p className="text-slate-800">{selectedCluster.commonRootCause}</p>
            </div>
            <RiskLevelText level={selectedCluster.riskLevel} />
          </div>
        )}

        {/* API Error Banner with Explicit Fallback Option (never masks errors) */}
        {errorMsg && (
          <div className="bg-red-50 border border-red-200 rounded-md p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-2.5 text-xs text-red-900">
              <AlertCircle className="h-4 w-4 text-[#DC4545] shrink-0 mt-0.5" />
              <div>
                <div className="font-semibold">Live Gemini API Unavailable</div>
                <p className="mt-0.5 text-red-800">{errorMsg}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleRunFallbackDemo}
              className="px-3.5 py-2 text-xs font-medium text-slate-900 bg-white border border-slate-300 rounded-md hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              Run Deterministic Fallback Demo
            </button>
          </div>
        )}

        {!geminiConfigured && !errorMsg && !activeAnalysis && (
          <div className="bg-amber-50 border border-amber-200 rounded-md px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-amber-900">
            <span>
              Server reports <code className="font-mono">GEMINI_API_KEY</code> is not configured in environment secrets. You can run the clearly labeled Deterministic Fallback Demo or configure the key in AI Studio Secrets.
            </span>
            <button
              type="button"
              onClick={handleRunFallbackDemo}
              className="px-3 py-1.5 font-medium bg-white border border-amber-300 rounded hover:bg-amber-100/60 whitespace-nowrap shrink-0"
            >
              Run Fallback Demo
            </button>
          </div>
        )}
      </div>

      {/* Empty state prior to running analysis */}
      {!activeAnalysis && !loading && (
        <div className="bg-white border border-slate-200 rounded-lg p-10 text-center space-y-3">
          <Cpu className="h-8 w-8 text-[#2457D6] mx-auto" />
          <h3 className="font-display text-sm font-semibold text-slate-900">
            Ready to Analyze Grievance Root Cause
          </h3>
          <p className="text-xs text-slate-500 max-w-lg mx-auto leading-relaxed">
            Click <strong>Analyze with Gemini AI</strong> above to evaluate the selected grievance against the Bhopal complaint history, separate observed evidence from AI-inferred root causes, and generate preventive actions.
          </p>
        </div>
      )}

      {/* AI Analysis Result Interface */}
      {activeAnalysis && (
        <div className="space-y-5">
          {/* Epistemic Provenance & Verification Banner */}
          <div
            className={`rounded-lg border px-5 py-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3 ${
              activeAnalysis.source === "gemini"
                ? "bg-white border-slate-200"
                : "bg-amber-50/70 border-amber-200"
            }`}
          >
            <div className="flex items-start gap-3">
              <ShieldAlert className="h-4 w-4 text-[#F59E0B] mt-0.5 shrink-0" />
              <div className="text-xs space-y-0.5">
                <div className="font-semibold text-slate-900 flex flex-wrap items-center gap-2">
                  <span>
                    {activeAnalysis.source === "gemini"
                      ? `Analysis Engine: ${activeAnalysis.modelLabel} (Live Gemini API)`
                      : "Analysis Engine: Deterministic Heuristic Fallback (Demo Mode — Not Live Gemini Output)"}
                  </span>
                  <span className="text-slate-300">·</span>
                  <span className="font-mono text-slate-500 font-normal">
                    {activeAnalysis.analyzedAt.slice(0, 16).replace("T", " ")}
                  </span>
                </div>
                <p className="text-slate-600">
                  Inferred root causes are analytical hypotheses{" "}
                  <strong>requiring field verification</strong> before engineering sign-off, distinct from observed complaint records.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleGeneratePlanFromAnalysis}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#13B8A6] rounded-md hover:bg-[#0F9D8D] transition-colors whitespace-nowrap"
              >
                <ShieldCheck className="h-4 w-4" />
                <span>Generate Preventive Action Plan</span>
              </button>
            </div>
          </div>

          {planCreatedToast && (
            <div className="bg-teal-50 border border-teal-200 text-teal-900 rounded-md px-4 py-2.5 text-xs flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-[#13B8A6] shrink-0" />
              <span>{planCreatedToast}</span>
            </div>
          )}

          {/* Top Summary & Classification Row */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-8 bg-white border border-slate-200 rounded-lg p-5 space-y-4">
              <div>
                <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                  A. Extracted Problem Understanding
                </div>
                <p className="text-sm font-medium text-slate-900 mt-1.5 leading-relaxed">
                  {activeAnalysis.result.complaint_summary}
                </p>
              </div>

              <div className="pt-4 border-t border-slate-100">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                    B. AI-Inferred Root Cause (Hypothesis — Verification Required:{" "}
                    {activeAnalysis.result.verification_required ? "Yes" : "No"})
                  </span>
                  <span className="text-xs font-medium text-[#2457D6]">
                    Type: {activeAnalysis.result.root_cause_type}
                  </span>
                </div>
                <p className="text-sm text-slate-900 mt-1.5 leading-relaxed bg-[#F5F7FA] p-3.5 rounded-md border border-slate-200">
                  {activeAnalysis.result.root_cause}
                </p>
              </div>
            </div>

            {/* Classification & Confidence Card */}
            <div className="lg:col-span-4 bg-white border border-slate-200 rounded-lg p-5 space-y-3.5">
              <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                Classification & Confidence
              </div>

              <div className="space-y-2.5 text-xs">
                <div className="flex justify-between py-1.5 border-b border-slate-100">
                  <span className="text-slate-500">Category</span>
                  <span className="font-medium text-slate-900">
                    {activeAnalysis.result.category}
                  </span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-slate-100">
                  <span className="text-slate-500">Responsible Dept</span>
                  <span className="font-medium text-slate-900">
                    {activeAnalysis.result.department}
                  </span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-slate-100">
                  <span className="text-slate-500">Assessed Severity</span>
                  <PriorityIndicator priority={activeAnalysis.result.severity} />
                </div>
                <div className="flex justify-between py-1.5 border-b border-slate-100">
                  <span className="text-slate-500">Repeat Complaint Risk</span>
                  <RiskLevelText level={activeAnalysis.result.repeat_risk} />
                </div>
              </div>

              <div className="pt-1">
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <span className="text-slate-600 font-medium">Evidence Confidence</span>
                  <span className="font-mono font-bold text-slate-900 tabular-nums">
                    {activeAnalysis.result.confidence}%
                  </span>
                </div>
                <div className="h-2 w-full bg-slate-100 rounded-xs overflow-hidden">
                  <div
                    className="h-full bg-[#2457D6]"
                    style={{ width: `${activeAnalysis.result.confidence}%` }}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Evidence vs Similar Complaints */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-6 bg-white border border-slate-200 rounded-lg p-5 space-y-3">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-900">
                <FileSearch className="h-4 w-4 text-[#2457D6]" />
                <span>Observed Supporting Evidence (Database Facts)</span>
              </div>
              <ul className="space-y-2 text-xs text-slate-700">
                {activeAnalysis.result.evidence.map((ev, idx) => (
                  <li
                    key={idx}
                    className="flex items-start gap-2.5 p-2.5 rounded-md bg-[#F5F7FA] border border-slate-200/70"
                  >
                    <span className="font-mono text-[11px] font-semibold text-slate-500 mt-0.5">
                      {String(idx + 1).padStart(2, "0")}.
                    </span>
                    <span className="leading-relaxed">{ev}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="lg:col-span-6 bg-white border border-slate-200 rounded-lg p-5 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-900">
                  <GitMerge className="h-4 w-4 text-[#13B8A6]" />
                  <span>
                    Detected Similar Complaints ({activeAnalysis.result.similar_complaints.length})
                  </span>
                </div>
                <span className="text-[11px] text-slate-500">Click ID to inspect</span>
              </div>
              {linkedGrievances.length === 0 ? (
                <p className="text-xs text-slate-500 py-4">
                  No other matching complaints linked in this analysis.
                </p>
              ) : (
                <div className="divide-y divide-slate-100 max-h-60 overflow-y-auto">
                  {linkedGrievances.map((lg) => (
                    <button
                      key={lg.id}
                      type="button"
                      onClick={() => onInspectGrievance(lg.id)}
                      className="w-full py-2 text-left hover:bg-slate-50 flex items-start justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 text-xs">
                          <span className="font-mono font-medium text-[#2457D6]">{lg.id}</span>
                          <span className="text-slate-400">·</span>
                          <span className="text-slate-700 font-medium">{lg.location}</span>
                          <span className="text-slate-400">·</span>
                          <span className="font-mono text-slate-500 tabular-nums">
                            {lg.submittedAt}
                          </span>
                        </div>
                        <p className="text-xs text-slate-600 truncate mt-0.5">{lg.description}</p>
                      </div>
                      <span className="text-[11px] font-medium text-slate-500 whitespace-nowrap shrink-0">
                        {lg.status}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Corrective vs Preventive Recommendations */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-3">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-900">
                <Wrench className="h-4 w-4 text-[#F59E0B]" />
                <span>Immediate Corrective Actions (Symptom Relief)</span>
              </div>
              <ul className="space-y-2 text-xs text-slate-700">
                {activeAnalysis.result.corrective_actions.map((act, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <span className="font-mono text-slate-400 mt-0.5">•</span>
                    <span className="leading-relaxed">{act}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-3">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-900">
                <ShieldCheck className="h-4 w-4 text-[#13B8A6]" />
                <span>Systemic Preventive Actions (Stop Future Recurrence)</span>
              </div>
              <ul className="space-y-2 text-xs text-slate-700">
                {activeAnalysis.result.preventive_actions.map((act, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <span className="font-mono text-[#13B8A6] font-semibold mt-0.5">
                      {i + 1}.
                    </span>
                    <span className="leading-relaxed">{act}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
