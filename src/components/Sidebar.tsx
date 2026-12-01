import {
  Activity,
  BarChart3,
  Building2,
  ClipboardList,
  Cpu,
  FileSpreadsheet,
  LayoutDashboard,
  MapPin,
  Settings as SettingsIcon,
  ShieldCheck,
  X,
} from "lucide-react";
import type { ActiveNavSection } from "../types/grievance";

interface SidebarProps {
  activeSection: ActiveNavSection;
  onSelect: (section: ActiveNavSection) => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  counts: {
    pendingGrievances: number;
    highRiskClusters: number;
    activePlans: number;
  };
}

const NAV_ITEMS: {
  id: ActiveNavSection;
  label: string;
  icon: typeof LayoutDashboard;
}[] = [
  { id: "overview", label: "Overview", icon: LayoutDashboard },
  { id: "grievances", label: "Grievance Management", icon: ClipboardList },
  { id: "ai-analysis", label: "AI Root-Cause Analysis", icon: Cpu },
  { id: "repeat-intelligence", label: "Repeat Complaint Intel", icon: Activity },
  { id: "geographic", label: "Geographic Intelligence", icon: MapPin },
  { id: "departments", label: "Department Performance", icon: Building2 },
  { id: "preventive-actions", label: "Preventive Action Center", icon: ShieldCheck },
  { id: "reports", label: "Reports & Analytics", icon: FileSpreadsheet },
  { id: "settings", label: "Settings", icon: SettingsIcon },
];

export function Sidebar({
  activeSection,
  onSelect,
  mobileOpen,
  onCloseMobile,
  counts,
}: SidebarProps) {
  const navContent = (
    <div className="flex h-full flex-col bg-[#101B33] text-slate-200 select-none">
      {/* Brand Block */}
      <div className="flex items-center justify-between px-5 py-5 border-b border-white/10">
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-[#2457D6] text-white font-display font-bold text-sm tracking-tight">
            GI
          </div>
          <div className="min-w-0">
            <div className="font-display text-sm font-semibold tracking-tight text-white truncate">
              Grievance Intelligence
            </div>
            <div className="text-[11px] text-slate-400 truncate">
              Bhopal Civic Operations
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={onCloseMobile}
          className="lg:hidden p-1.5 text-slate-400 hover:text-white rounded-md"
          aria-label="Close navigation menu"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Navigation Links */}
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1" aria-label="Primary Sidebar">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeSection === item.id;
          const countVal =
            item.id === "grievances"
              ? counts.pendingGrievances
              : item.id === "repeat-intelligence"
              ? counts.highRiskClusters
              : item.id === "preventive-actions"
              ? counts.activePlans
              : null;

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                onSelect(item.id);
                onCloseMobile();
              }}
              className={`w-full flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-md text-[13px] font-medium transition-colors text-left ${
                isActive
                  ? "bg-[#2457D6] text-white"
                  : "text-slate-300 hover:bg-white/5 hover:text-white"
              }`}
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <Icon
                  className={`h-4 w-4 shrink-0 ${
                    isActive ? "text-white" : "text-slate-400"
                  }`}
                />
                <span className="truncate">{item.label}</span>
              </span>
              {countVal !== null && countVal > 0 && (
                <span
                  className={`font-mono text-[11px] tabular-nums shrink-0 ${
                    isActive ? "text-blue-100" : "text-slate-400"
                  }`}
                >
                  {countVal}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Quiet Dataset Provenance Note */}
      <div className="px-4 py-4 border-t border-white/10 text-[11px] text-slate-400 space-y-1">
        <div className="flex items-center gap-2 text-slate-300 font-medium">
          <BarChart3 className="h-3.5 w-3.5 text-[#13B8A6] shrink-0" />
          <span>Root-Cause Prevention Mode</span>
        </div>
        <p className="leading-relaxed text-slate-400">
          Fictional Bhopal demonstration dataset. AI root causes require field verification.
        </p>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop persistent sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 border-r border-slate-800/40 bg-[#101B33]">
        {navContent}
      </aside>

      {/* Mobile slide-over sidebar */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/60"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-68 max-w-[85vw] h-full">{navContent}</aside>
        </div>
      )}
    </>
  );
}
