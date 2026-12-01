import { useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Cpu,
  Download,
  Edit3,
  Link2,
  Loader2,
  MapPin,
  Plus,
  RefreshCw,
  Search,
  X,
} from "lucide-react";
import { BHOPAL_LOCALITIES } from "../data/mockGrievances";
import {
  fetchQuickAIInsight,
  runDeterministicQuickInsight,
} from "../services/aiService";
import {
  CATEGORIES,
  DEPARTMENTS,
  exportGrievancesToCsv,
} from "../services/analyticsService";
import type {
  BhopalLocality,
  DepartmentName,
  Grievance,
  GrievanceCategory,
  GrievancePriority,
  GrievanceStatus,
  QuickInsightResult,
} from "../types/grievance";
import { PriorityIndicator, StatusIndicator } from "../components/StatusText";

interface GrievanceManagementViewProps {
  grievances: Grievance[];
  selectedId: string | null;
  onSelectId: (id: string | null) => void;
  onAddGrievance: (g: Grievance) => void;
  onUpdateGrievance: (updated: Grievance) => void;
  onAnalyzeWithAI: (grievanceId: string) => void;
  preferOfflineFallback?: boolean;
}

const LOCALITIES = Object.keys(BHOPAL_LOCALITIES) as BhopalLocality[];
const STATUSES: GrievanceStatus[] = ["Pending", "In Progress", "Reopened", "Resolved"];
const PRIORITIES: GrievancePriority[] = ["Critical", "High", "Medium", "Low"];

const CATEGORY_TO_DEFAULT_DEPT: Record<GrievanceCategory, DepartmentName> = {
  "Water Supply": "Water Supply",
  "Road Damage": "Roads & Infrastructure",
  Electricity: "Electricity",
  Sanitation: "Sanitation",
  "Public Services": "Municipal Corporation",
  Other: "Municipal Corporation",
};

export function GrievanceManagementView({
  grievances,
  selectedId,
  onSelectId,
  onAddGrievance,
  onUpdateGrievance,
  onAnalyzeWithAI,
  preferOfflineFallback = false,
}: GrievanceManagementViewProps) {
  const [search, setSearch] = useState("");
  const [catFilter, setCatFilter] = useState<string>("All");
  const [deptFilter, setDeptFilter] = useState<string>("All");
  const [locFilter, setLocFilter] = useState<string>("All");
  const [statusFilter, setStatusFilter] = useState<string>("All");

  const [submitModalOpen, setSubmitModalOpen] = useState(false);
  const [editingMode, setEditingMode] = useState(false);

  // Submission form state
  const [formCitizen, setFormCitizen] = useState("");
  const [formContact, setFormContact] = useState("");
  const [formCategory, setFormCategory] = useState<GrievanceCategory>("Water Supply");
  const [formSubcategory, setFormSubcategory] = useState("Main Pipeline Leakage");
  const [formLocation, setFormLocation] = useState<BhopalLocality>("Arera Colony");
  const [formAddress, setFormAddress] = useState("");
  const [formDepartment, setFormDepartment] = useState<DepartmentName>("Water Supply");
  const [formPriority, setFormPriority] = useState<GrievancePriority>("High");
  const [formPrevRef, setFormPrevRef] = useState("");
  const [formDescription, setFormDescription] = useState("");
  const [formError, setFormError] = useState<string | null>(null);

  // Detail drawer resolution / update state
  const [newStatus, setNewStatus] = useState<GrievanceStatus>("In Progress");
  const [newDept, setNewDept] = useState<DepartmentName>("Water Supply");
  const [resolutionNote, setResolutionNote] = useState("");
  const [adminConfirmedClosure, setAdminConfirmedClosure] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);

  // Edit complaint fields
  const [editDesc, setEditDesc] = useState("");
  const [editSubcat, setEditSubcat] = useState("");
  const [editAddress, setEditAddress] = useState("");
  const [editPriority, setEditPriority] = useState<GrievancePriority>("High");

  // Quick AI Insight state (cached per grievance id)
  const [quickInsights, setQuickInsights] = useState<
    Record<string, QuickInsightResult>
  >({});
  const [insightLoading, setInsightLoading] = useState(false);
  const [insightError, setInsightError] = useState<string | null>(null);

  const selectedGrievance = useMemo(
    () => grievances.find((g) => g.id === selectedId) ?? null,
    [grievances, selectedId]
  );

  const activeQuickInsight = selectedGrievance
    ? quickInsights[selectedGrievance.id] ?? null
    : null;

  useEffect(() => {
    if (!selectedGrievance) return;
    setInsightError(null);

    if (quickInsights[selectedGrievance.id]) {
      setInsightLoading(false);
      return;
    }

    if (preferOfflineFallback) {
      const fallback = runDeterministicQuickInsight(selectedGrievance, grievances);
      setQuickInsights((prev) => ({
        ...prev,
        [selectedGrievance.id]: fallback,
      }));
      return;
    }

    const controller = new AbortController();
    setInsightLoading(true);

    fetchQuickAIInsight(selectedGrievance, grievances, controller.signal).then(
      (res) => {
        if (controller.signal.aborted) return;
        setInsightLoading(false);
        if (res.ok) {
          setQuickInsights((prev) => ({
            ...prev,
            [selectedGrievance.id]: res.data,
          }));
        } else if (res.code !== "ABORTED") {
          setInsightError(res.error);
        }
      }
    );

    return () => controller.abort();
  }, [selectedGrievance?.id, preferOfflineFallback]);

  const handleRefreshQuickInsight = async () => {
    if (!selectedGrievance) return;
    setInsightError(null);

    if (preferOfflineFallback) {
      const fallback = runDeterministicQuickInsight(selectedGrievance, grievances);
      setQuickInsights((prev) => ({
        ...prev,
        [selectedGrievance.id]: fallback,
      }));
      return;
    }

    setInsightLoading(true);
    const res = await fetchQuickAIInsight(selectedGrievance, grievances);
    setInsightLoading(false);
    if (res.ok) {
      setQuickInsights((prev) => ({
        ...prev,
        [selectedGrievance.id]: res.data,
      }));
    } else {
      setInsightError(res.error);
    }
  };

  const handleRunFallbackQuickInsight = () => {
    if (!selectedGrievance) return;
    setInsightError(null);
    const fallback = runDeterministicQuickInsight(selectedGrievance, grievances);
    setQuickInsights((prev) => ({
      ...prev,
      [selectedGrievance.id]: fallback,
    }));
  };

  useEffect(() => {
    if (!selectedGrievance) return;
    setNewStatus(selectedGrievance.status);
    setNewDept(selectedGrievance.department);
    setResolutionNote(selectedGrievance.resolutionDetails ?? "");
    setAdminConfirmedClosure(selectedGrievance.status === "Resolved");
    setDetailError(null);
    setEditingMode(false);
    setEditDesc(selectedGrievance.description);
    setEditSubcat(selectedGrievance.subcategory);
    setEditAddress(selectedGrievance.addressDetail);
    setEditPriority(selectedGrievance.priority);
  }, [selectedGrievance]);

  const openDetail = (g: Grievance) => {
    onSelectId(g.id);
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...grievances]
      .sort((a, b) => b.submittedAt.localeCompare(a.submittedAt))
      .filter((g) => {
        if (catFilter !== "All" && g.category !== catFilter) return false;
        if (deptFilter !== "All" && g.department !== deptFilter) return false;
        if (locFilter !== "All" && g.location !== locFilter) return false;
        if (statusFilter !== "All" && g.status !== statusFilter) return false;
        if (!q) return true;
        return (
          g.id.toLowerCase().includes(q) ||
          g.citizenName.toLowerCase().includes(q) ||
          g.description.toLowerCase().includes(q) ||
          g.location.toLowerCase().includes(q) ||
          g.subcategory.toLowerCase().includes(q)
        );
      });
  }, [grievances, search, catFilter, deptFilter, locFilter, statusFilter]);

  const handleSubmitNew = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (formCitizen.trim().length < 2) {
      setFormError("Please enter a valid citizen name (fictional demo identity).");
      return;
    }
    if (formAddress.trim().length < 5) {
      setFormError("Please specify a street/sector address within the locality.");
      return;
    }
    if (formDescription.trim().length < 15) {
      setFormError("Please provide a detailed grievance description (at least 15 characters).");
      return;
    }

    const nextNum =
      1001 +
      grievances.reduce((max, g) => {
        const parsed = Number(g.id.split("-").pop() ?? 0);
        return Math.max(max, Number.isFinite(parsed) ? parsed : 0);
      }, 1048);

    const locMeta = BHOPAL_LOCALITIES[formLocation];
    const jitterLat = (Math.random() - 0.5) * 0.004;
    const jitterLng = (Math.random() - 0.5) * 0.004;

    const slaMap: Record<GrievancePriority, number> = {
      Critical: 24,
      High: 48,
      Medium: 96,
      Low: 168,
    };

    const created: Grievance = {
      id: `GRV-2026-${nextNum}`,
      citizenName: formCitizen.trim(),
      citizenContact: formContact.trim() || "+91-98260-00000",
      description: formDescription.trim(),
      category: formCategory,
      subcategory: formSubcategory.trim() || formCategory,
      location: formLocation,
      ward: locMeta.ward,
      addressDetail: formAddress.trim(),
      lat: Number((locMeta.lat + jitterLat).toFixed(4)),
      lng: Number((locMeta.lng + jitterLng).toFixed(4)),
      department: formDepartment,
      submittedAt: "2026-11-30",
      priority: formPriority,
      status: "Pending",
      previousComplaintRef: formPrevRef.trim() || undefined,
      slaHours: slaMap[formPriority],
      notes: [
        {
          id: `n-${typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID().slice(0, 8) : Date.now()}`,
          author: "Intake Portal",
          timestamp: "2026-11-30 10:55",
          text: "Grievance registered via administrator console.",
          type: "status_change",
        },
      ],
      isSimulatedDemo: true,
    };

    onAddGrievance(created);
    setSubmitModalOpen(false);
    setFormCitizen("");
    setFormContact("");
    setFormAddress("");
    setFormPrevRef("");
    setFormDescription("");
    openDetail(created);
  };

  const handleSaveStatusAndNotes = () => {
    if (!selectedGrievance) return;
    setDetailError(null);

    if (newStatus === "Resolved") {
      if (!adminConfirmedClosure) {
        setDetailError(
          "Administrator confirmation is required before marking a grievance officially Resolved."
        );
        return;
      }
      if (resolutionNote.trim().length < 10) {
        setDetailError("Please record resolution details (at least 10 characters) before closing.");
        return;
      }
    }

    const updated: Grievance = {
      ...selectedGrievance,
      status: newStatus,
      department: newDept,
      resolvedAt:
        newStatus === "Resolved"
          ? selectedGrievance.resolvedAt ?? "2026-11-30"
          : undefined,
      resolutionHours:
        newStatus === "Resolved"
          ? selectedGrievance.resolutionHours ?? 28
          : selectedGrievance.resolutionHours,
      resolutionDetails: resolutionNote.trim() || selectedGrievance.resolutionDetails,
      notes: [
        ...selectedGrievance.notes,
        {
          id: `n-${typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID().slice(0, 8) : Date.now()}`,
          author: "A. Deshmukh (Admin)",
          timestamp: new Date().toISOString().slice(0, 16).replace("T", " "),
          text: `Updated status to ${newStatus} · Dept: ${newDept}${
            resolutionNote.trim() ? ` · Note: ${resolutionNote.trim()}` : ""
          }`,
          type: newStatus === "Resolved" ? "resolution" : "status_change",
        },
      ],
    };
    onUpdateGrievance(updated);
  };

  const handleSaveEdit = () => {
    if (!selectedGrievance) return;
    if (editDesc.trim().length < 10) {
      setDetailError("Description must be at least 10 characters.");
      return;
    }
    const updated: Grievance = {
      ...selectedGrievance,
      description: editDesc.trim(),
      subcategory: editSubcat.trim() || selectedGrievance.subcategory,
      addressDetail: editAddress.trim() || selectedGrievance.addressDetail,
      priority: editPriority,
    };
    onUpdateGrievance(updated);
    setEditingMode(false);
    setDetailError(null);
  };

  return (
    <div className="space-y-4">
      {/* Filter & Action Toolbar */}
      <div className="bg-white border border-slate-200 rounded-lg p-4 space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search ID, citizen, description, locality..."
              className="w-full h-9 pl-9 pr-3 text-xs bg-[#F5F7FA] border border-slate-200 rounded-md focus:outline-none focus:border-[#2457D6] focus:bg-white"
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs text-slate-500 tabular-nums mr-1">
              Showing {filtered.length} of {grievances.length} grievances
            </span>
            <button
              type="button"
              disabled={filtered.length === 0}
              onClick={() =>
                exportGrievancesToCsv(
                  filtered,
                  `grievances_filtered_${new Date().toISOString().slice(0, 10)}.csv`
                )
              }
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Download CSV</span>
            </button>
            <button
              type="button"
              onClick={() => setSubmitModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-[#2457D6] rounded-md hover:bg-[#1D46B0] transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Submit Grievance</span>
            </button>
          </div>
        </div>

        {/* Multi-facet filters */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5 pt-2 border-t border-slate-100">
          <select
            aria-label="Filter by category"
            value={catFilter}
            onChange={(e) => setCatFilter(e.target.value)}
            className="h-8 px-2.5 text-xs bg-[#F5F7FA] border border-slate-200 rounded-md text-slate-700"
          >
            <option value="All">All Categories</option>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by department"
            value={deptFilter}
            onChange={(e) => setDeptFilter(e.target.value)}
            className="h-8 px-2.5 text-xs bg-[#F5F7FA] border border-slate-200 rounded-md text-slate-700"
          >
            <option value="All">All Departments</option>
            {DEPARTMENTS.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by Bhopal locality"
            value={locFilter}
            onChange={(e) => setLocFilter(e.target.value)}
            className="h-8 px-2.5 text-xs bg-[#F5F7FA] border border-slate-200 rounded-md text-slate-700"
          >
            <option value="All">All Bhopal Localities</option>
            {LOCALITIES.map((loc) => (
              <option key={loc} value={loc}>
                {loc}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="h-8 px-2.5 text-xs bg-[#F5F7FA] border border-slate-200 rounded-md text-slate-700"
          >
            <option value="All">All Statuses</option>
            {STATUSES.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Main Split View: Table + Detail Inspector */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        <div
          className={`${
            selectedGrievance ? "xl:col-span-7" : "xl:col-span-12"
          } bg-white border border-slate-200 rounded-lg overflow-hidden`}
        >
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold text-slate-600 uppercase tracking-wider">
                  <th className="py-2.5 px-3.5">ID</th>
                  <th className="py-2.5 px-3.5">Citizen & Issue</th>
                  <th className="py-2.5 px-3.5">Locality</th>
                  <th className="py-2.5 px-3.5">Department</th>
                  <th className="py-2.5 px-3.5">Priority</th>
                  <th className="py-2.5 px-3.5">Status</th>
                  <th className="py-2.5 px-3.5">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filtered.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-10 text-center text-slate-500">
                      No grievances match your active filters.
                    </td>
                  </tr>
                ) : (
                  filtered.map((g) => {
                    const isSelected = selectedGrievance?.id === g.id;
                    return (
                      <tr
                        key={g.id}
                        onClick={() => openDetail(g)}
                        className={`cursor-pointer transition-colors ${
                          isSelected ? "bg-[#2457D6]/8" : "hover:bg-slate-50"
                        }`}
                      >
                        <td className="py-2.5 px-3.5 font-mono font-medium text-[#2457D6] whitespace-nowrap">
                          {g.id}
                        </td>
                        <td className="py-2.5 px-3.5 max-w-xs">
                          <div className="font-medium text-slate-900 truncate">
                            {g.category} · {g.subcategory}
                          </div>
                          <div className="text-[11px] text-slate-500 truncate mt-0.5">
                            {g.citizenName} — {g.description}
                          </div>
                        </td>
                        <td className="py-2.5 px-3.5 text-slate-700 whitespace-nowrap">
                          {g.location}
                        </td>
                        <td className="py-2.5 px-3.5 text-slate-600 whitespace-nowrap">
                          {g.department}
                        </td>
                        <td className="py-2.5 px-3.5 whitespace-nowrap">
                          <PriorityIndicator priority={g.priority} />
                        </td>
                        <td className="py-2.5 px-3.5 whitespace-nowrap">
                          <StatusIndicator status={g.status} />
                        </td>
                        <td className="py-2.5 px-3.5 font-mono text-slate-500 tabular-nums whitespace-nowrap">
                          {g.submittedAt}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Detail Inspector Panel */}
        {selectedGrievance && (
          <div className="xl:col-span-5 bg-white border border-slate-200 rounded-lg p-5 space-y-4">
            <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-200">
              <div>
                <div className="flex items-center gap-2 text-xs text-slate-500">
                  <span className="font-mono font-semibold text-[#2457D6]">
                    {selectedGrievance.id}
                  </span>
                  <span>·</span>
                  <span>{selectedGrievance.ward}</span>
                  <span>·</span>
                  <span className="font-mono tabular-nums">{selectedGrievance.submittedAt}</span>
                </div>
                <h3 className="font-display text-base font-semibold text-slate-900 mt-1">
                  {selectedGrievance.category}: {selectedGrievance.subcategory}
                </h3>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setEditingMode((v) => !v)}
                  className="p-1.5 text-slate-500 hover:text-slate-900 border border-slate-200 rounded-md"
                  title="Edit grievance details"
                >
                  <Edit3 className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => onSelectId(null)}
                  className="p-1.5 text-slate-500 hover:text-slate-900 border border-slate-200 rounded-md"
                  aria-label="Close detail panel"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            {/* Primary AI CTA */}
            <button
              type="button"
              onClick={() => onAnalyzeWithAI(selectedGrievance.id)}
              className="w-full flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-[#2457D6] rounded-md hover:bg-[#1D46B0] transition-colors"
            >
              <Cpu className="h-4 w-4" />
              <span>Analyze with Gemini AI (Root-Cause & Similar Tickets)</span>
            </button>

            {/* Quick AI Insight Summary Widget */}
            <div className="bg-[#F5F7FA] border border-slate-200 rounded-md p-3.5 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-900">
                  <Cpu className="h-3.5 w-3.5 text-[#2457D6] shrink-0" />
                  <span>Quick AI Insight</span>
                </div>
                <div className="flex items-center gap-2">
                  {activeQuickInsight && (
                    <span className="text-[11px] text-slate-500 whitespace-nowrap">
                      {activeQuickInsight.source === "gemini"
                        ? "Gemini 4 Hydrogen"
                        : "Offline Fallback"}
                    </span>
                  )}
                  <button
                    type="button"
                    disabled={insightLoading}
                    onClick={handleRefreshQuickInsight}
                    title="Refresh Quick AI Insight"
                    aria-label="Refresh Quick AI Insight"
                    className="p-1 text-slate-500 hover:text-slate-900 rounded hover:bg-slate-200/70 disabled:opacity-50 transition-colors"
                  >
                    <RefreshCw
                      className={`h-3.5 w-3.5 ${insightLoading ? "animate-spin" : ""}`}
                    />
                  </button>
                </div>
              </div>

              {insightLoading ? (
                <div className="flex items-center gap-2 text-xs text-slate-500 py-1">
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-[#2457D6] shrink-0" />
                  <span>Generating severity &amp; primary risk summary...</span>
                </div>
              ) : insightError ? (
                <div className="space-y-2">
                  <div className="flex items-start gap-2 text-xs text-red-800">
                    <AlertCircle className="h-3.5 w-3.5 text-[#DC4545] shrink-0 mt-0.5" />
                    <span className="leading-snug">{insightError}</span>
                  </div>
                  <button
                    type="button"
                    onClick={handleRunFallbackQuickInsight}
                    className="px-2.5 py-1 text-[11px] font-medium text-slate-800 bg-white border border-slate-300 rounded hover:bg-slate-50"
                  >
                    Use Offline Fallback Insight
                  </button>
                </div>
              ) : activeQuickInsight ? (
                <div className="space-y-2">
                  <p className="text-xs text-slate-800 leading-relaxed">
                    {activeQuickInsight.oneSentenceSummary}
                  </p>
                  <div className="flex flex-wrap items-center gap-2 pt-1.5 border-t border-slate-200/80 text-[11px] text-slate-600">
                    <PriorityIndicator priority={activeQuickInsight.assessedSeverity} />
                    <span aria-hidden="true" className="text-slate-300">
                      ·
                    </span>
                    <span>
                      Primary Risk:{" "}
                      <strong className="font-medium text-slate-800">
                        {activeQuickInsight.primaryRiskFactor}
                      </strong>
                    </span>
                  </div>
                </div>
              ) : (
                <p className="text-xs text-slate-500">
                  Click refresh to generate a severity and risk summary.
                </p>
              )}
            </div>

            {/* Citizen & Location Metadata */}
            <div className="grid grid-cols-2 gap-3 text-xs bg-[#F5F7FA] p-3.5 rounded-md border border-slate-200/80">
              <div>
                <span className="text-slate-500 block text-[11px]">Citizen (Demo ID)</span>
                <span className="font-medium text-slate-900">{selectedGrievance.citizenName}</span>
                <span className="block text-[11px] text-slate-500 font-mono">
                  {selectedGrievance.citizenContact}
                </span>
              </div>
              <div>
                <span className="text-slate-500 block text-[11px]">Location</span>
                <span className="font-medium text-slate-900 inline-flex items-center gap-1">
                  <MapPin className="h-3 w-3 text-slate-500" />
                  {selectedGrievance.location}
                </span>
                <span className="block text-[11px] text-slate-500 truncate">
                  {selectedGrievance.addressDetail}
                </span>
              </div>
              <div>
                <span className="text-slate-500 block text-[11px]">Current Status</span>
                <div className="mt-0.5">
                  <StatusIndicator status={selectedGrievance.status} />
                </div>
              </div>
              <div>
                <span className="text-slate-500 block text-[11px]">Priority / SLA</span>
                <div className="mt-0.5 flex items-center gap-2">
                  <PriorityIndicator priority={selectedGrievance.priority} />
                  <span className="text-[11px] text-slate-500 font-mono tabular-nums">
                    ({selectedGrievance.slaHours}h)
                  </span>
                </div>
              </div>
            </div>

            {/* Previous reference link */}
            {selectedGrievance.previousComplaintRef && (
              <div className="flex items-center justify-between text-xs bg-amber-50 border border-amber-200 rounded-md px-3 py-2 text-amber-900">
                <span className="flex items-center gap-1.5">
                  <Link2 className="h-3.5 w-3.5 shrink-0" />
                  <span>
                    Linked to previous complaint{" "}
                    <strong className="font-mono">
                      {selectedGrievance.previousComplaintRef}
                    </strong>
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() => {
                    const prev = grievances.find(
                      (item) => item.id === selectedGrievance.previousComplaintRef
                    );
                    if (prev) openDetail(prev);
                  }}
                  className="text-[#2457D6] font-medium hover:underline whitespace-nowrap"
                >
                  Open Ref
                </button>
              </div>
            )}

            {/* Description or Edit Form */}
            {editingMode ? (
              <div className="space-y-2.5 border border-slate-200 rounded-md p-3">
                <div className="text-xs font-semibold text-slate-800">Edit Grievance Fields</div>
                <div>
                  <label className="block text-[11px] text-slate-500 mb-1">Subcategory</label>
                  <input
                    type="text"
                    value={editSubcat}
                    onChange={(e) => setEditSubcat(e.target.value)}
                    className="w-full h-8 px-2.5 text-xs border border-slate-200 rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-500 mb-1">Address Detail</label>
                  <input
                    type="text"
                    value={editAddress}
                    onChange={(e) => setEditAddress(e.target.value)}
                    className="w-full h-8 px-2.5 text-xs border border-slate-200 rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-500 mb-1">Priority</label>
                  <select
                    value={editPriority}
                    onChange={(e) => setEditPriority(e.target.value as GrievancePriority)}
                    className="w-full h-8 px-2 text-xs border border-slate-200 rounded-md"
                  >
                    {PRIORITIES.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] text-slate-500 mb-1">Description</label>
                  <textarea
                    rows={3}
                    value={editDesc}
                    onChange={(e) => setEditDesc(e.target.value)}
                    className="w-full p-2 text-xs border border-slate-200 rounded-md"
                  />
                </div>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setEditingMode(false)}
                    className="px-3 py-1.5 text-xs text-slate-600 border border-slate-200 rounded-md"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleSaveEdit}
                    className="px-3 py-1.5 text-xs font-medium text-white bg-[#2457D6] rounded-md"
                  >
                    Save Edits
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-1.5">
                <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                  Citizen Complaint Description
                </div>
                <p className="text-xs text-slate-800 leading-relaxed">
                  {selectedGrievance.description}
                </p>
              </div>
            )}

            {/* Resolution & Department Update Form */}
            <div className="pt-3 border-t border-slate-200 space-y-3">
              <div className="text-xs font-semibold text-slate-900">
                Administrator Workflow & Status Update
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] text-slate-500 mb-1">Status</label>
                  <select
                    value={newStatus}
                    onChange={(e) => setNewStatus(e.target.value as GrievanceStatus)}
                    className="w-full h-8 px-2 text-xs bg-white border border-slate-200 rounded-md"
                  >
                    {STATUSES.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] text-slate-500 mb-1">
                    Assigned Department
                  </label>
                  <select
                    value={newDept}
                    onChange={(e) => setNewDept(e.target.value as DepartmentName)}
                    className="w-full h-8 px-2 text-xs bg-white border border-slate-200 rounded-md"
                  >
                    {DEPARTMENTS.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[11px] text-slate-500 mb-1">
                  Resolution / Field Verification Notes
                </label>
                <textarea
                  rows={2}
                  value={resolutionNote}
                  onChange={(e) => setResolutionNote(e.target.value)}
                  placeholder="Record field engineer findings, repair details, or root-cause verification notes..."
                  className="w-full p-2 text-xs bg-white border border-slate-200 rounded-md focus:outline-none focus:border-[#2457D6]"
                />
              </div>

              {newStatus === "Resolved" && (
                <label className="flex items-start gap-2 text-xs text-slate-700 bg-slate-50 p-2.5 rounded-md border border-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={adminConfirmedClosure}
                    onChange={(e) => setAdminConfirmedClosure(e.target.checked)}
                    className="mt-0.5 rounded border-slate-300"
                  />
                  <span>
                    I confirm as administrator that field verification is complete and this complaint can be marked officially Resolved.
                  </span>
                </label>
              )}

              {detailError && (
                <div className="text-xs text-[#DC4545] bg-red-50 border border-red-200 rounded-md px-3 py-2">
                  {detailError}
                </div>
              )}

              <button
                type="button"
                onClick={handleSaveStatusAndNotes}
                className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-900 bg-slate-100 hover:bg-slate-200 border border-slate-300 rounded-md transition-colors"
              >
                <CheckCircle2 className="h-3.5 w-3.5 text-[#13B8A6]" />
                <span>Save Status & Assignment</span>
              </button>
            </div>

            {/* Activity Log */}
            {selectedGrievance.notes.length > 0 && (
              <div className="pt-3 border-t border-slate-200 space-y-2">
                <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                  Audit & Resolution Log
                </div>
                <div className="space-y-2 max-h-36 overflow-y-auto">
                  {selectedGrievance.notes.map((n) => (
                    <div key={n.id} className="text-[11px] text-slate-600 bg-slate-50 p-2 rounded">
                      <div className="flex justify-between font-medium text-slate-800">
                        <span>{n.author}</span>
                        <span className="font-mono text-slate-400">{n.timestamp}</span>
                      </div>
                      <p className="mt-0.5">{n.text}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Submit New Grievance Modal */}
      {submitModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60">
          <div className="bg-white border border-slate-200 rounded-lg w-full max-w-xl max-h-[90vh] overflow-y-auto shadow-xl">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h3 className="font-display text-base font-semibold text-slate-900">
                  Register Citizen Grievance
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Demo records are persisted locally for immediate clustering & Gemini AI analysis.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSubmitModalOpen(false)}
                className="p-1.5 text-slate-400 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSubmitNew} className="p-5 space-y-3.5 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-700 mb-1">
                    Citizen Name (Fictional Demo) *
                  </label>
                  <input
                    type="text"
                    required
                    value={formCitizen}
                    onChange={(e) => setFormCitizen(e.target.value)}
                    placeholder="e.g., Rameshwar Shukla"
                    className="w-full h-9 px-3 border border-slate-200 rounded-md focus:outline-none focus:border-[#2457D6]"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">
                    Contact Number
                  </label>
                  <input
                    type="text"
                    value={formContact}
                    onChange={(e) => setFormContact(e.target.value)}
                    placeholder="+91-98260-XXXXX"
                    className="w-full h-9 px-3 border border-slate-200 rounded-md focus:outline-none focus:border-[#2457D6]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Category *</label>
                  <select
                    value={formCategory}
                    onChange={(e) => {
                      const cat = e.target.value as GrievanceCategory;
                      setFormCategory(cat);
                      setFormDepartment(CATEGORY_TO_DEFAULT_DEPT[cat]);
                    }}
                    className="w-full h-9 px-2.5 border border-slate-200 rounded-md bg-white"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Subcategory *</label>
                  <input
                    type="text"
                    required
                    value={formSubcategory}
                    onChange={(e) => setFormSubcategory(e.target.value)}
                    placeholder="e.g., Main Pipeline Leakage"
                    className="w-full h-9 px-3 border border-slate-200 rounded-md"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-700 mb-1">
                    Bhopal Locality *
                  </label>
                  <select
                    value={formLocation}
                    onChange={(e) => setFormLocation(e.target.value as BhopalLocality)}
                    className="w-full h-9 px-2.5 border border-slate-200 rounded-md bg-white"
                  >
                    {LOCALITIES.map((loc) => (
                      <option key={loc} value={loc}>
                        {loc}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">
                    Assigned Department *
                  </label>
                  <select
                    value={formDepartment}
                    onChange={(e) => setFormDepartment(e.target.value as DepartmentName)}
                    className="w-full h-9 px-2.5 border border-slate-200 rounded-md bg-white"
                  >
                    {DEPARTMENTS.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-700 mb-1">
                    Street / Sector Address *
                  </label>
                  <input
                    type="text"
                    required
                    value={formAddress}
                    onChange={(e) => setFormAddress(e.target.value)}
                    placeholder="e.g., E-4/55, near Market"
                    className="w-full h-9 px-3 border border-slate-200 rounded-md"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block font-medium text-slate-700 mb-1">Priority</label>
                    <select
                      value={formPriority}
                      onChange={(e) => setFormPriority(e.target.value as GrievancePriority)}
                      className="w-full h-9 px-2 border border-slate-200 rounded-md bg-white"
                    >
                      {PRIORITIES.map((p) => (
                        <option key={p} value={p}>
                          {p}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block font-medium text-slate-700 mb-1">
                      Previous Ref ID
                    </label>
                    <input
                      type="text"
                      value={formPrevRef}
                      onChange={(e) => setFormPrevRef(e.target.value)}
                      placeholder="GRV-2026-..."
                      className="w-full h-9 px-2.5 border border-slate-200 rounded-md font-mono"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="block font-medium text-slate-700 mb-1">
                  Complaint Description *
                </label>
                <textarea
                  rows={3}
                  required
                  value={formDescription}
                  onChange={(e) => setFormDescription(e.target.value)}
                  placeholder="Describe the issue, duration, and any prior unsuccessful repairs..."
                  className="w-full p-3 border border-slate-200 rounded-md focus:outline-none focus:border-[#2457D6]"
                />
              </div>

              {formError && (
                <div className="text-xs text-[#DC4545] bg-red-50 border border-red-200 rounded-md px-3 py-2">
                  {formError}
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setSubmitModalOpen(false)}
                  className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-medium text-white bg-[#2457D6] rounded-md hover:bg-[#1D46B0]"
                >
                  Register Grievance
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
