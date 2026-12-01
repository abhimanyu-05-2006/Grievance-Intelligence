import { useEffect, useMemo, useState } from "react";
import { Sidebar } from "./components/Sidebar";
import { TopBar } from "./components/TopBar";
import { fetchApiHealth } from "./services/aiService";
import { filterGrievancesByDateRange } from "./services/analyticsService";
import { dataService } from "./services/dataService";
import { detectRepeatClusters } from "./services/similarityEngine";
import type {
  ActiveNavSection,
  DateRangeFilter,
  Grievance,
  PreventiveActionPlan,
  StoredAIAnalysis,
  SystemSettings,
} from "./types/grievance";
import { AIAnalysisView } from "./views/AIAnalysisView";
import { DepartmentPerformanceView } from "./views/DepartmentPerformanceView";
import { GeographicIntelligenceView } from "./views/GeographicIntelligenceView";
import { GrievanceManagementView } from "./views/GrievanceManagementView";
import { OverviewView } from "./views/OverviewView";
import { PreventiveActionCenterView } from "./views/PreventiveActionCenterView";
import { RepeatIntelligenceView } from "./views/RepeatIntelligenceView";
import { ReportsAnalyticsView } from "./views/ReportsAnalyticsView";
import { SettingsView } from "./views/SettingsView";

export default function App() {
  const [activeSection, setActiveSection] = useState<ActiveNavSection>("overview");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [grievances, setGrievances] = useState<Grievance[]>(() =>
    dataService.loadGrievances()
  );
  const [plans, setPlans] = useState<PreventiveActionPlan[]>(() =>
    dataService.loadPlans()
  );
  const [cachedAnalyses, setCachedAnalyses] = useState<
    Record<string, StoredAIAnalysis>
  >(() => dataService.loadAnalyses());
  const [settings, setSettings] = useState<SystemSettings>(() =>
    dataService.loadSettings()
  );

  const [globalSearch, setGlobalSearch] = useState("");
  const [dateRange, setDateRange] = useState<DateRangeFilter>("30d");
  const [geminiConfigured, setGeminiConfigured] = useState(false);

  // Cross-module selection state for seamless hackathon workflow
  const [selectedGrievanceId, setSelectedGrievanceId] = useState<string | null>(
    "GRV-2026-1002"
  );
  const [aiTargetId, setAiTargetId] = useState<string>("GRV-2026-1002");
  const [aiTargetType, setAiTargetType] = useState<"grievance" | "cluster">(
    "grievance"
  );
  const [highlightedClusterId, setHighlightedClusterId] = useState<string | null>(
    null
  );

  useEffect(() => {
    fetchApiHealth().then((h) => {
      setGeminiConfigured(h.geminiConfigured);
    });
  }, []);

  const scopedGrievances = useMemo(() => {
    const byDate = filterGrievancesByDateRange(grievances, dateRange);
    const q = globalSearch.trim().toLowerCase();
    if (!q || activeSection === "grievances") return byDate;
    return byDate.filter(
      (g) =>
        g.id.toLowerCase().includes(q) ||
        g.location.toLowerCase().includes(q) ||
        g.category.toLowerCase().includes(q) ||
        g.description.toLowerCase().includes(q) ||
        g.department.toLowerCase().includes(q)
    );
  }, [grievances, dateRange, globalSearch, activeSection]);

  const clusters = useMemo(
    () => detectRepeatClusters(scopedGrievances, settings),
    [scopedGrievances, settings]
  );

  const handleAddGrievance = (created: Grievance) => {
    const next = [created, ...grievances];
    setGrievances(next);
    dataService.saveGrievances(next);
  };

  const handleUpdateGrievance = (updated: Grievance) => {
    const next = grievances.map((g) => (g.id === updated.id ? updated : g));
    setGrievances(next);
    dataService.saveGrievances(next);
  };

  const handleSaveAnalysis = (analysis: StoredAIAnalysis) => {
    const next = { ...cachedAnalyses, [analysis.targetId]: analysis };
    setCachedAnalyses(next);
    dataService.saveAnalyses(next);
  };

  const handleAddPlan = (plan: PreventiveActionPlan) => {
    const next = [plan, ...plans];
    setPlans(next);
    dataService.savePlans(next);
  };

  const handleUpdatePlan = (updated: PreventiveActionPlan) => {
    const next = plans.map((p) => (p.id === updated.id ? updated : p));
    setPlans(next);
    dataService.savePlans(next);
  };

  const handleSaveSettings = (nextSettings: SystemSettings) => {
    setSettings(nextSettings);
    dataService.saveSettings(nextSettings);
  };

  const handleResetDemo = () => {
    const reset = dataService.resetAllDemoData();
    setGrievances(reset.grievances);
    setPlans(reset.plans);
    setCachedAnalyses(reset.analyses);
    setSettings(reset.settings);
    setSelectedGrievanceId("GRV-2026-1002");
    setAiTargetId("GRV-2026-1002");
    setAiTargetType("grievance");
  };

  // Cross-module navigation handlers
  const handleInspectGrievance = (grievanceId: string) => {
    setSelectedGrievanceId(grievanceId);
    setActiveSection("grievances");
  };

  const handleAnalyzeGrievance = (grievanceId: string) => {
    setAiTargetId(grievanceId);
    setAiTargetType("grievance");
    setActiveSection("ai-analysis");
  };

  const handleAnalyzeCluster = (clusterId: string) => {
    setAiTargetId(clusterId);
    setAiTargetType("cluster");
    setActiveSection("ai-analysis");
  };

  const handleOpenCluster = (clusterId: string) => {
    setHighlightedClusterId(clusterId);
    setActiveSection("repeat-intelligence");
  };

  const handleCreatePlanAndOpenCenter = (plan: PreventiveActionPlan) => {
    handleAddPlan(plan);
    setActiveSection("preventive-actions");
  };

  const sidebarCounts = {
    pendingGrievances: scopedGrievances.filter((g) => g.status !== "Resolved").length,
    highRiskClusters: clusters.filter(
      (c) => c.riskLevel === "Critical" || c.riskLevel === "High"
    ).length,
    activePlans: plans.filter((p) => p.status !== "Verified & Closed").length,
  };

  return (
    <div className="min-h-screen flex bg-[#F5F7FA] text-slate-900">
      <Sidebar
        activeSection={activeSection}
        onSelect={setActiveSection}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        counts={sidebarCounts}
      />

      <div className="flex-1 flex flex-col min-w-0">
        <TopBar
          activeSection={activeSection}
          searchQuery={globalSearch}
          onSearchChange={setGlobalSearch}
          dateRange={dateRange}
          onDateRangeChange={setDateRange}
          grievances={grievances}
          clusters={clusters}
          geminiConfigured={geminiConfigured}
          preferOfflineFallback={settings.preferOfflineFallback}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          onSelectGrievance={handleInspectGrievance}
          onSelectCluster={handleOpenCluster}
          onNavigate={setActiveSection}
        />

        <main className="flex-1 p-4 lg:p-6 max-w-[1600px] w-full mx-auto">
          {activeSection === "overview" && (
            <OverviewView
              grievances={scopedGrievances}
              clusters={clusters}
              onNavigate={setActiveSection}
              onInspectGrievance={handleInspectGrievance}
              onAnalyzeGrievance={handleAnalyzeGrievance}
              onOpenCluster={handleOpenCluster}
            />
          )}

          {activeSection === "grievances" && (
            <GrievanceManagementView
              grievances={scopedGrievances}
              selectedId={selectedGrievanceId}
              onSelectId={setSelectedGrievanceId}
              onAddGrievance={handleAddGrievance}
              onUpdateGrievance={handleUpdateGrievance}
              onAnalyzeWithAI={handleAnalyzeGrievance}
              preferOfflineFallback={settings.preferOfflineFallback}
            />
          )}

          {activeSection === "ai-analysis" && (
            <AIAnalysisView
              grievances={scopedGrievances}
              clusters={clusters}
              selectedTargetId={aiTargetId}
              selectedTargetType={aiTargetType}
              onSelectTarget={(id, type) => {
                setAiTargetId(id);
                setAiTargetType(type);
              }}
              cachedAnalyses={cachedAnalyses}
              onSaveAnalysis={handleSaveAnalysis}
              onCreatePreventivePlan={handleAddPlan}
              onInspectGrievance={handleInspectGrievance}
              geminiConfigured={geminiConfigured}
              preferOfflineFallback={settings.preferOfflineFallback}
            />
          )}

          {activeSection === "repeat-intelligence" && (
            <RepeatIntelligenceView
              grievances={scopedGrievances}
              clusters={clusters}
              highlightedClusterId={highlightedClusterId}
              onAnalyzeCluster={handleAnalyzeCluster}
              onInspectGrievance={handleInspectGrievance}
              onCreatePlanFromCluster={handleCreatePlanAndOpenCenter}
            />
          )}

          {activeSection === "geographic" && (
            <GeographicIntelligenceView
              grievances={scopedGrievances}
              clusters={clusters}
              onInspectGrievance={handleInspectGrievance}
              onAnalyzeCluster={handleAnalyzeCluster}
            />
          )}

          {activeSection === "departments" && (
            <DepartmentPerformanceView
              grievances={scopedGrievances}
              clusters={clusters}
            />
          )}

          {activeSection === "preventive-actions" && (
            <PreventiveActionCenterView
              plans={plans}
              clusters={clusters}
              onAddPlan={handleAddPlan}
              onUpdatePlan={handleUpdatePlan}
            />
          )}

          {activeSection === "reports" && (
            <ReportsAnalyticsView
              grievances={scopedGrievances}
              clusters={clusters}
              plans={plans}
            />
          )}

          {activeSection === "settings" && (
            <SettingsView
              settings={settings}
              geminiConfigured={geminiConfigured}
              onSaveSettings={handleSaveSettings}
              onResetDemoData={handleResetDemo}
            />
          )}
        </main>
      </div>
    </div>
  );
}
