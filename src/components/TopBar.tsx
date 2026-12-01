import { useState, useRef, useEffect } from "react";
import {
  AlertTriangle,
  Bell,
  Calendar,
  ChevronDown,
  Menu,
  Search,
  User,
} from "lucide-react";
import type {
  ActiveNavSection,
  DateRangeFilter,
  Grievance,
  RepeatCluster,
} from "../types/grievance";

interface TopBarProps {
  activeSection: ActiveNavSection;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  dateRange: DateRangeFilter;
  onDateRangeChange: (r: DateRangeFilter) => void;
  grievances: Grievance[];
  clusters: RepeatCluster[];
  geminiConfigured: boolean;
  preferOfflineFallback: boolean;
  onOpenMobileMenu: () => void;
  onSelectGrievance: (grievanceId: string) => void;
  onSelectCluster: (clusterId: string) => void;
  onNavigate: (section: ActiveNavSection) => void;
}

const SECTION_TITLES: Record<ActiveNavSection, string> = {
  overview: "Executive Overview",
  grievances: "Grievance Management",
  "ai-analysis": "AI Root-Cause Analysis",
  "repeat-intelligence": "Repeat Complaint Intelligence",
  geographic: "Geographic Intelligence — Bhopal",
  departments: "Department Performance",
  "preventive-actions": "Preventive Action Center",
  reports: "Reports & Analytics",
  settings: "System Settings",
};

export function TopBar({
  activeSection,
  searchQuery,
  onSearchChange,
  dateRange,
  onDateRangeChange,
  grievances,
  clusters,
  geminiConfigured,
  preferOfflineFallback,
  onOpenMobileMenu,
  onSelectGrievance,
  onSelectCluster,
  onNavigate,
}: TopBarProps) {
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [searchFocused, setSearchFocused] = useState(false);

  const notifRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setProfileOpen(false);
      }
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setSearchFocused(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const criticalClusters = clusters.filter(
    (c) => c.riskLevel === "Critical" || c.riskLevel === "High"
  );

  const quickMatches =
    searchQuery.trim().length >= 2
      ? grievances
          .filter((g) => {
            const q = searchQuery.toLowerCase();
            return (
              g.id.toLowerCase().includes(q) ||
              g.location.toLowerCase().includes(q) ||
              g.category.toLowerCase().includes(q) ||
              g.description.toLowerCase().includes(q) ||
              g.citizenName.toLowerCase().includes(q)
            );
          })
          .slice(0, 6)
      : [];

  return (
    <header className="sticky top-0 z-30 h-16 bg-white border-b border-slate-200 px-4 lg:px-6 flex items-center justify-between gap-4">
      {/* Left: Mobile trigger + Contextual title */}
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          className="lg:hidden p-2 -ml-2 rounded-md text-slate-600 hover:bg-slate-100"
          aria-label="Open navigation"
        >
          <Menu className="h-5 w-5" />
        </button>
        <div className="min-w-0">
          <h1 className="font-display text-base font-semibold text-slate-900 truncate">
            {SECTION_TITLES[activeSection]}
          </h1>
        </div>
      </div>

      {/* Center: Global Search + Date Filter */}
      <div className="flex items-center gap-3 flex-1 max-w-xl justify-end md:justify-center">
        <div ref={searchRef} className="relative flex-1 max-w-sm hidden sm:block">
          <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onFocus={() => setSearchFocused(true)}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search ticket ID, Bhopal locality, or issue..."
            className="w-full h-9 pl-9 pr-3 text-sm bg-[#F5F7FA] border border-slate-200 rounded-md text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#2457D6] focus:bg-white transition-colors"
          />
          {searchFocused && quickMatches.length > 0 && (
            <div className="absolute left-0 right-0 top-11 bg-white border border-slate-200 rounded-md shadow-lg py-1.5 z-50">
              <div className="px-3 py-1 text-[11px] font-medium text-slate-500 border-b border-slate-100">
                Matching Grievances ({quickMatches.length})
              </div>
              {quickMatches.map((g) => (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => {
                    onSelectGrievance(g.id);
                    setSearchFocused(false);
                  }}
                  className="w-full px-3 py-2 text-left hover:bg-slate-50 flex items-start justify-between gap-3 border-b border-slate-50 last:border-0"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-xs">
                      <span className="font-mono font-medium text-[#2457D6]">{g.id}</span>
                      <span className="text-slate-400">·</span>
                      <span className="text-slate-700 font-medium">{g.location}</span>
                    </div>
                    <p className="text-xs text-slate-500 truncate mt-0.5">{g.description}</p>
                  </div>
                  <span className="text-[11px] text-slate-500 whitespace-nowrap shrink-0">
                    {g.status}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Date Filter */}
        <div className="relative flex items-center shrink-0">
          <Calendar className="h-3.5 w-3.5 text-slate-500 absolute left-2.5 pointer-events-none" />
          <select
            aria-label="Date range filter"
            value={dateRange}
            onChange={(e) => onDateRangeChange(e.target.value as DateRangeFilter)}
            className="h-9 pl-8 pr-7 text-xs font-medium bg-[#F5F7FA] border border-slate-200 rounded-md text-slate-700 focus:outline-none focus:border-[#2457D6] appearance-none cursor-pointer"
          >
            <option value="7d">Last 7 Days</option>
            <option value="30d">Last 30 Days</option>
            <option value="90d">Last 90 Days</option>
            <option value="all">All Records</option>
          </select>
          <ChevronDown className="h-3.5 w-3.5 text-slate-400 absolute right-2 pointer-events-none" />
        </div>
      </div>

      {/* Right: Demo Indicator, Notifications, User Profile */}
      <div className="flex items-center gap-3 shrink-0">
        {/* Truthful Demo / AI mode indicator */}
        <button
          type="button"
          onClick={() => onNavigate("settings")}
          className="hidden md:flex items-center gap-2 px-2.5 py-1.5 rounded-md border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs text-slate-700 whitespace-nowrap shrink-0 transition-colors"
          title="View AI & Simulation Settings"
        >
          <span className="font-medium text-slate-800">Demo Data</span>
          <span className="text-slate-300">·</span>
          <span
            className={
              geminiConfigured && !preferOfflineFallback
                ? "text-[#13B8A6] font-medium"
                : "text-amber-700 font-medium"
            }
          >
            {geminiConfigured && !preferOfflineFallback
              ? "Gemini API Ready"
              : "Offline Fallback Mode"}
          </span>
        </button>

        {/* Notifications */}
        <div ref={notifRef} className="relative">
          <button
            type="button"
            onClick={() => setNotifOpen((v) => !v)}
            className="relative h-9 w-9 flex items-center justify-center rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-slate-600"
            aria-label="Systemic cluster notifications"
          >
            <Bell className="h-4 w-4" />
            {criticalClusters.length > 0 && (
              <span className="absolute -top-1 -right-1 h-4 min-w-4 px-1 rounded-xs bg-[#DC4545] text-white font-mono text-[10px] font-semibold flex items-center justify-center tabular-nums">
                {criticalClusters.length}
              </span>
            )}
          </button>

          {notifOpen && (
            <div className="absolute right-0 top-11 w-80 bg-white border border-slate-200 rounded-md shadow-lg z-50">
              <div className="px-3.5 py-2.5 border-b border-slate-100 flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-900">
                  Systemic Repeat Alerts
                </span>
                <span className="text-[11px] text-slate-500 tabular-nums">
                  {criticalClusters.length} active
                </span>
              </div>
              <div className="max-h-72 overflow-y-auto divide-y divide-slate-100">
                {criticalClusters.length === 0 ? (
                  <div className="p-4 text-xs text-slate-500">
                    No critical repeat clusters detected in current range.
                  </div>
                ) : (
                  criticalClusters.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => {
                        onSelectCluster(c.id);
                        setNotifOpen(false);
                      }}
                      className="w-full px-3.5 py-2.5 text-left hover:bg-slate-50 flex items-start gap-2.5"
                    >
                      <AlertTriangle
                        className={`h-4 w-4 mt-0.5 shrink-0 ${
                          c.riskLevel === "Critical" ? "text-[#DC4545]" : "text-[#F59E0B]"
                        }`}
                      />
                      <div className="min-w-0">
                        <div className="text-xs font-medium text-slate-900 truncate">
                          {c.title}
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
                          {c.complaints.length} complaints · Risk {c.riskScore}/100 ({c.riskLevel})
                        </div>
                      </div>
                    </button>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        {/* User Profile */}
        <div ref={profileRef} className="relative">
          <button
            type="button"
            onClick={() => setProfileOpen((v) => !v)}
            className="h-9 flex items-center gap-2 pl-2 pr-2.5 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-left"
          >
            <div className="h-6 w-6 rounded-sm bg-[#101B33] text-white text-[11px] font-semibold flex items-center justify-center shrink-0">
              AD
            </div>
            <span className="hidden xl:inline text-xs font-medium text-slate-800 whitespace-nowrap">
              A. Deshmukh
            </span>
            <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
          </button>

          {profileOpen && (
            <div className="absolute right-0 top-11 w-60 bg-white border border-slate-200 rounded-md shadow-lg p-3 z-50 space-y-2">
              <div className="flex items-center gap-2.5 pb-2 border-b border-slate-100">
                <div className="h-8 w-8 rounded-sm bg-[#101B33] text-white text-xs font-semibold flex items-center justify-center">
                  <User className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-slate-900">
                    Aniruddha Deshmukh
                  </div>
                  <div className="text-[11px] text-slate-500 truncate">
                    Municipal Admin · Bhopal Zone
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  onNavigate("reports");
                  setProfileOpen(false);
                }}
                className="w-full text-left px-2 py-1.5 text-xs text-slate-700 hover:bg-slate-50 rounded-sm"
              >
                Executive Reports
              </button>
              <button
                type="button"
                onClick={() => {
                  onNavigate("settings");
                  setProfileOpen(false);
                }}
                className="w-full text-left px-2 py-1.5 text-xs text-slate-700 hover:bg-slate-50 rounded-sm"
              >
                Configuration & Demo Reset
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
