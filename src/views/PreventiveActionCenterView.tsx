import { useState } from "react";
import {
  CheckSquare,
  Plus,
  ShieldCheck,
  Square,
  TrendingDown,
  X,
} from "lucide-react";
import { BHOPAL_LOCALITIES } from "../data/mockGrievances";
import { CATEGORIES, DEPARTMENTS } from "../services/analyticsService";
import type {
  ActionPlanStatus,
  BhopalLocality,
  DepartmentName,
  GrievanceCategory,
  GrievancePriority,
  PreventiveActionPlan,
  RepeatCluster,
  RootCauseType,
} from "../types/grievance";
import { PlanStatusText, PriorityIndicator } from "../components/StatusText";

interface PreventiveActionCenterViewProps {
  plans: PreventiveActionPlan[];
  clusters: RepeatCluster[];
  onAddPlan: (plan: PreventiveActionPlan) => void;
  onUpdatePlan: (plan: PreventiveActionPlan) => void;
}

const PLAN_STATUSES: ActionPlanStatus[] = [
  "Proposed",
  "Field Inspection",
  "In Execution",
  "Monitoring (30-Day)",
  "Verified & Closed",
];

const LOCALITIES = Object.keys(BHOPAL_LOCALITIES) as BhopalLocality[];

export function PreventiveActionCenterView({
  plans,
  clusters,
  onAddPlan,
  onUpdatePlan,
}: PreventiveActionCenterViewProps) {
  const [selectedPlanId, setSelectedPlanId] = useState<string | null>(plans[0]?.id ?? null);
  const [createOpen, setCreateOpen] = useState(false);

  // Form state for new plan
  const [problemTitle, setProblemTitle] = useState("");
  const [location, setLocation] = useState<BhopalLocality>("Arera Colony");
  const [category, setCategory] = useState<GrievanceCategory>("Water Supply");
  const [rootCause, setRootCause] = useState("");
  const [rootCauseType, setRootCauseType] = useState<RootCauseType>("Infrastructure");
  const [intervention, setIntervention] = useState("");
  const [dept, setDept] = useState<DepartmentName>("Water Supply");
  const [priority, setPriority] = useState<GrievancePriority>("Critical");
  const [deadline, setDeadline] = useState("2026-12-22");
  const [expectedOutcome, setExpectedOutcome] = useState("");
  const [verificationMethod, setVerificationMethod] = useState("");
  const [formErr, setFormErr] = useState<string | null>(null);

  const selectedPlan = plans.find((p) => p.id === selectedPlanId) ?? plans[0] ?? null;

  const prefillFromCluster = (clusterId: string) => {
    const c = clusters.find((item) => item.id === clusterId);
    if (!c) return;
    setProblemTitle(c.title);
    setLocation(c.location);
    setCategory(c.category);
    setRootCause(c.commonRootCause);
    setRootCauseType(c.rootCauseType);
    setIntervention(c.recommendedIntervention);
    setDept(c.department);
    setPriority(c.riskLevel === "Critical" ? "Critical" : "High");
    setExpectedOutcome(
      `Reduce repeat ${c.category.toLowerCase()} complaints in ${c.location} by >75% over 30 days.`
    );
    setVerificationMethod(
      "Field engineering inspection sign-off + 30-day recurrence count below 1 ticket/week."
    );
  };

  const handleToggleStep = (plan: PreventiveActionPlan, stepId: string) => {
    const updatedSteps = plan.steps.map((s) =>
      s.id === stepId ? { ...s, completed: !s.completed } : s
    );
    const completedCount = updatedSteps.filter((s) => s.completed).length;
    const ratio = updatedSteps.length > 0 ? completedCount / updatedSteps.length : 0;

    // Dynamically project post-intervention reduction as execution progresses
    const projectedPost = Number(
      Math.max(0.2, plan.baselineWeeklyComplaints * (1 - ratio * 0.78)).toFixed(1)
    );

    onUpdatePlan({
      ...plan,
      steps: updatedSteps,
      postInterventionWeeklyComplaints: projectedPost,
      updatedAt: "2026-11-30",
    });
  };

  const handleStatusChange = (plan: PreventiveActionPlan, status: ActionPlanStatus) => {
    const ratioMap: Record<ActionPlanStatus, number> = {
      Proposed: 0.95,
      "Field Inspection": 0.75,
      "In Execution": 0.5,
      "Monitoring (30-Day)": 0.25,
      "Verified & Closed": 0.12,
    };
    onUpdatePlan({
      ...plan,
      status,
      postInterventionWeeklyComplaints: Number(
        Math.max(0.1, plan.baselineWeeklyComplaints * ratioMap[status]).toFixed(1)
      ),
      updatedAt: "2026-11-30",
    });
  };

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormErr(null);
    if (problemTitle.trim().length < 8 || rootCause.trim().length < 10 || intervention.trim().length < 10) {
      setFormErr("Please complete Problem Title, Root Cause Hypothesis, and Intervention details.");
      return;
    }

    const matchingCluster = clusters.find(
      (c) => c.location === location && c.category === category
    );

    const newPlan: PreventiveActionPlan = {
      id: `ACT-2026-${String(plans.length + 1).padStart(2, "0")}`,
      problemTitle: problemTitle.trim(),
      location,
      category,
      supportingComplaintIds: matchingCluster?.complaintIds ?? [],
      supportingEvidence: matchingCluster
        ? `${matchingCluster.complaints.length} linked grievances in ${location} over ${matchingCluster.periodLabel}.`
        : `Administrator-initiated preventive intervention for ${location}.`,
      rootCauseHypothesis: rootCause.trim(),
      rootCauseType,
      recommendedIntervention: intervention.trim(),
      steps: [
        { id: "st-1", label: `Conduct field inspection in ${location}`, completed: false },
        { id: "st-2", label: intervention.trim(), completed: false },
        { id: "st-3", label: "Confirm technical sign-off with department head", completed: false },
        { id: "st-4", label: "Monitor complaints for 30 days to verify reduction", completed: false },
      ],
      responsibleDepartment: dept,
      priority,
      suggestedDeadline: deadline,
      expectedOutcome:
        expectedOutcome.trim() || `Eliminate recurring ${category.toLowerCase()} complaints in ${location}.`,
      verificationMethod:
        verificationMethod.trim() || "30-day post-intervention complaint volume audit.",
      status: "Proposed",
      createdAt: "2026-11-30",
      updatedAt: "2026-11-30",
      baselineWeeklyComplaints: matchingCluster
        ? Number((matchingCluster.complaints.length / 4).toFixed(1))
        : 1.5,
      postInterventionWeeklyComplaints: matchingCluster
        ? Number((matchingCluster.complaints.length / 4).toFixed(1))
        : 1.5,
    };

    onAddPlan(newPlan);
    setSelectedPlanId(newPlan.id);
    setCreateOpen(false);
    setProblemTitle("");
    setRootCause("");
    setIntervention("");
    setExpectedOutcome("");
    setVerificationMethod("");
  };

  return (
    <div className="space-y-5">
      {/* Header Bar */}
      <div className="bg-white border border-slate-200 rounded-lg p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-base font-semibold text-slate-900">
            Preventive Action Center
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Track systemic interventions from field inspection through 30-day recurrence verification—preventing repeat complaints instead of closing symptoms.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            if (clusters[0]) prefillFromCluster(clusters[0].id);
            setCreateOpen(true);
          }}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#2457D6] rounded-md hover:bg-[#1D46B0] transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>New Preventive Action Plan</span>
        </button>
      </div>

      {/* Master-Detail Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* Plans List */}
        <div className="xl:col-span-5 space-y-3">
          {plans.map((plan) => {
            const isActive = selectedPlan?.id === plan.id;
            const completedSteps = plan.steps.filter((s) => s.completed).length;
            const reductionPct =
              plan.baselineWeeklyComplaints > 0
                ? Math.max(
                    0,
                    Math.round(
                      ((plan.baselineWeeklyComplaints -
                        plan.postInterventionWeeklyComplaints) /
                        plan.baselineWeeklyComplaints) *
                        100
                    )
                  )
                : 0;

            return (
              <button
                key={plan.id}
                type="button"
                onClick={() => setSelectedPlanId(plan.id)}
                className={`w-full text-left bg-white rounded-lg p-4 border transition-colors space-y-2.5 ${
                  isActive
                    ? "border-[#2457D6] ring-1 ring-[#2457D6]/20"
                    : "border-slate-200 hover:border-slate-300"
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-mono font-semibold text-[#2457D6]">{plan.id}</span>
                  <PlanStatusText status={plan.status} />
                </div>
                <div className="font-display text-sm font-semibold text-slate-900">
                  {plan.problemTitle}
                </div>
                <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                  <span>{plan.location}</span>
                  <span>·</span>
                  <span>{plan.responsibleDepartment}</span>
                  <span>·</span>
                  <span className="font-mono tabular-nums">Due {plan.suggestedDeadline}</span>
                </div>
                <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs">
                  <span className="text-slate-600 tabular-nums">
                    Steps: {completedSteps}/{plan.steps.length}
                  </span>
                  <span className="inline-flex items-center gap-1 font-mono font-medium text-[#13B8A6] tabular-nums">
                    <TrendingDown className="h-3.5 w-3.5" />
                    {reductionPct}% recurrence drop
                  </span>
                </div>
              </button>
            );
          })}
        </div>

        {/* Selected Action Plan Workspace */}
        {selectedPlan && (
          <div className="xl:col-span-7 bg-white border border-slate-200 rounded-lg p-5 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 pb-4 border-b border-slate-200">
              <div>
                <div className="flex items-center gap-2 text-xs text-slate-500">
                  <span className="font-mono font-semibold text-[#2457D6]">
                    {selectedPlan.id}
                  </span>
                  <span>·</span>
                  <span>{selectedPlan.location}</span>
                  <span>·</span>
                  <span>{selectedPlan.category}</span>
                </div>
                <h3 className="font-display text-lg font-semibold text-slate-900 mt-1">
                  {selectedPlan.problemTitle}
                </h3>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <PriorityIndicator priority={selectedPlan.priority} />
              </div>
            </div>

            {/* Status & Department Controls */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-[#F5F7FA] border border-slate-200 rounded-md p-3.5 text-xs">
              <div>
                <label className="block text-[11px] text-slate-500 mb-1">
                  Action Lifecycle Status
                </label>
                <select
                  value={selectedPlan.status}
                  onChange={(e) =>
                    handleStatusChange(selectedPlan, e.target.value as ActionPlanStatus)
                  }
                  className="w-full h-8 px-2 bg-white border border-slate-200 rounded-md font-medium text-slate-900"
                >
                  {PLAN_STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] text-slate-500 mb-1">
                  Responsible Department
                </label>
                <select
                  value={selectedPlan.responsibleDepartment}
                  onChange={(e) =>
                    onUpdatePlan({
                      ...selectedPlan,
                      responsibleDepartment: e.target.value as DepartmentName,
                      updatedAt: "2026-11-30",
                    })
                  }
                  className="w-full h-8 px-2 bg-white border border-slate-200 rounded-md text-slate-900"
                >
                  {DEPARTMENTS.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <span className="block text-[11px] text-slate-500 mb-1">
                  Recurrence Impact (Tickets / Wk)
                </span>
                <div className="h-8 px-2.5 bg-white border border-slate-200 rounded-md flex items-center justify-between font-mono tabular-nums">
                  <span className="text-slate-500">
                    {selectedPlan.baselineWeeklyComplaints}
                  </span>
                  <span className="text-slate-400">→</span>
                  <span className="font-bold text-[#13B8A6]">
                    {selectedPlan.postInterventionWeeklyComplaints}
                  </span>
                </div>
              </div>
            </div>

            {/* Evidence & Root Cause Hypothesis */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div className="space-y-1.5">
                <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                  Supporting Evidence ({selectedPlan.supportingComplaintIds.length} Tickets)
                </div>
                <p className="text-slate-700 leading-relaxed bg-[#F5F7FA] p-3 rounded border border-slate-200/70">
                  {selectedPlan.supportingEvidence}
                </p>
              </div>
              <div className="space-y-1.5">
                <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                  Root Cause Hypothesis ({selectedPlan.rootCauseType})
                </div>
                <p className="text-slate-700 leading-relaxed bg-[#F5F7FA] p-3 rounded border border-slate-200/70">
                  {selectedPlan.rootCauseHypothesis}
                </p>
              </div>
            </div>

            {/* Execution Checklist */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-900 flex items-center gap-1.5">
                  <ShieldCheck className="h-4 w-4 text-[#13B8A6]" />
                  <span>Preventive Intervention Checklist</span>
                </span>
                <span className="text-[11px] text-slate-500">
                  Toggle steps to track execution & projected recurrence drop
                </span>
              </div>
              <div className="divide-y divide-slate-100 border border-slate-200 rounded-md">
                {selectedPlan.steps.map((step) => (
                  <button
                    key={step.id}
                    type="button"
                    onClick={() => handleToggleStep(selectedPlan, step.id)}
                    className="w-full px-3.5 py-2.5 text-left flex items-start gap-3 hover:bg-slate-50 transition-colors text-xs"
                  >
                    {step.completed ? (
                      <CheckSquare className="h-4 w-4 text-[#13B8A6] shrink-0 mt-0.5" />
                    ) : (
                      <Square className="h-4 w-4 text-slate-400 shrink-0 mt-0.5" />
                    )}
                    <span
                      className={
                        step.completed ? "line-through text-slate-400" : "text-slate-800"
                      }
                    >
                      {step.label}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            {/* Outcome & Verification */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-3 border-t border-slate-100 text-xs">
              <div>
                <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block mb-1">
                  Expected Outcome
                </span>
                <p className="text-slate-700">{selectedPlan.expectedOutcome}</p>
              </div>
              <div>
                <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block mb-1">
                  Verification Method
                </span>
                <p className="text-slate-700">{selectedPlan.verificationMethod}</p>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Create New Preventive Action Plan Modal */}
      {createOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60">
          <div className="bg-white border border-slate-200 rounded-lg w-full max-w-xl max-h-[90vh] overflow-y-auto shadow-xl">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h3 className="font-display text-base font-semibold text-slate-900">
                  Create Preventive Action Plan
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Pre-fill from an active repeat cluster or define a custom intervention.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="p-1.5 text-slate-400 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleCreateSubmit} className="p-5 space-y-3.5 text-xs">
              {clusters.length > 0 && (
                <div className="bg-[#F5F7FA] border border-slate-200 rounded-md p-3">
                  <label className="block font-medium text-slate-700 mb-1">
                    Quick Pre-fill from Repeat Cluster
                  </label>
                  <select
                    onChange={(e) => prefillFromCluster(e.target.value)}
                    className="w-full h-8 px-2.5 bg-white border border-slate-200 rounded-md"
                  >
                    {clusters.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.title} ({c.complaints.length} complaints)
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label className="block font-medium text-slate-700 mb-1">
                  Systemic Problem Title *
                </label>
                <input
                  type="text"
                  required
                  value={problemTitle}
                  onChange={(e) => setProblemTitle(e.target.value)}
                  className="w-full h-9 px-3 border border-slate-200 rounded-md"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Locality</label>
                  <select
                    value={location}
                    onChange={(e) => setLocation(e.target.value as BhopalLocality)}
                    className="w-full h-9 px-2.5 border border-slate-200 rounded-md bg-white"
                  >
                    {LOCALITIES.map((l) => (
                      <option key={l} value={l}>
                        {l}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Category</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as GrievanceCategory)}
                    className="w-full h-9 px-2.5 border border-slate-200 rounded-md bg-white"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Department</label>
                  <select
                    value={dept}
                    onChange={(e) => setDept(e.target.value as DepartmentName)}
                    className="w-full h-9 px-2 border border-slate-200 rounded-md bg-white"
                  >
                    {DEPARTMENTS.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Priority</label>
                  <select
                    value={priority}
                    onChange={(e) => setPriority(e.target.value as GrievancePriority)}
                    className="w-full h-9 px-2 border border-slate-200 rounded-md bg-white"
                  >
                    <option value="Critical">Critical</option>
                    <option value="High">High</option>
                    <option value="Medium">Medium</option>
                    <option value="Low">Low</option>
                  </select>
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Deadline</label>
                  <input
                    type="date"
                    value={deadline}
                    onChange={(e) => setDeadline(e.target.value)}
                    className="w-full h-9 px-2 border border-slate-200 rounded-md font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block font-medium text-slate-700 mb-1">
                  Root Cause Hypothesis *
                </label>
                <textarea
                  rows={2}
                  required
                  value={rootCause}
                  onChange={(e) => setRootCause(e.target.value)}
                  className="w-full p-2.5 border border-slate-200 rounded-md"
                />
              </div>

              <div>
                <label className="block font-medium text-slate-700 mb-1">
                  Recommended Preventive Intervention *
                </label>
                <textarea
                  rows={2}
                  required
                  value={intervention}
                  onChange={(e) => setIntervention(e.target.value)}
                  className="w-full p-2.5 border border-slate-200 rounded-md"
                />
              </div>

              {formErr && (
                <div className="text-xs text-[#DC4545] bg-red-50 border border-red-200 rounded px-3 py-2">
                  {formErr}
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setCreateOpen(false)}
                  className="px-4 py-2 border border-slate-200 rounded-md text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-[#2457D6] text-white font-medium rounded-md hover:bg-[#1D46B0]"
                >
                  Save Action Plan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
