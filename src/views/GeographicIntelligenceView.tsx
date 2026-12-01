import { useEffect, useMemo, useRef, useState } from "react";
import L from "leaflet";
import { Layers, MapPin, Repeat, ShieldAlert } from "lucide-react";
import { computeLocalityGeoSummaries } from "../services/analyticsService";
import type {
  BhopalLocality,
  Grievance,
  RepeatCluster,
} from "../types/grievance";
import { StatusIndicator } from "../components/StatusText";

interface GeographicIntelligenceViewProps {
  grievances: Grievance[];
  clusters: RepeatCluster[];
  onInspectGrievance: (grievanceId: string) => void;
  onAnalyzeCluster: (clusterId: string) => void;
}

const RISK_COLOR: Record<
  "critical" | "high" | "moderate" | "resolved",
  { hex: string; label: string; badgeText: string }
> = {
  critical: { hex: "#DC4545", label: "Critical Cluster", badgeText: "text-[#DC4545]" },
  high: { hex: "#F59E0B", label: "High Risk", badgeText: "text-amber-700" },
  moderate: { hex: "#EAB308", label: "Moderate Risk", badgeText: "text-yellow-700" },
  resolved: { hex: "#13B8A6", label: "Resolved / Low Risk", badgeText: "text-teal-700" },
};

// Schematic grid coordinates for offline / fallback mode representing Bhopal geography
const SCHEMATIC_POS: Record<BhopalLocality, { x: number; y: number }> = {
  "TT Nagar": { x: 24, y: 34 },
  "New Market": { x: 33, y: 40 },
  "MP Nagar": { x: 54, y: 42 },
  BHEL: { x: 80, y: 26 },
  "Arera Colony": { x: 53, y: 58 },
  Shahpura: { x: 46, y: 74 },
  "Kolar Road": { x: 36, y: 86 },
  "Hoshangabad Road": { x: 73, y: 79 },
};

export function GeographicIntelligenceView({
  grievances,
  clusters,
  onInspectGrievance,
  onAnalyzeCluster,
}: GeographicIntelligenceViewProps) {
  const summaries = useMemo(
    () => computeLocalityGeoSummaries(grievances, clusters),
    [grievances, clusters]
  );

  const [selectedLocality, setSelectedLocality] = useState<BhopalLocality>("Arera Colony");
  const [mapMode, setMapMode] = useState<"osm" | "schematic">("osm");
  const [tileWarning, setTileWarning] = useState(false);

  const mapContainerRef = useRef<HTMLDivElement>(null);
  const leafletMapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);

  const activeSummary = useMemo(
    () => summaries.find((s) => s.locality === selectedLocality) ?? summaries[0],
    [summaries, selectedLocality]
  );

  const matchingCluster = useMemo(
    () => clusters.find((c) => c.location === selectedLocality) ?? null,
    [clusters, selectedLocality]
  );

  useEffect(() => {
    if (mapMode !== "osm" || !mapContainerRef.current) return;

    if (!leafletMapRef.current) {
      const map = L.map(mapContainerRef.current, {
        center: [23.218, 77.432],
        zoom: 12,
        zoomControl: true,
      });

      const tileLayer = L.tileLayer(
        "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
        {
          attribution: "&copy; OpenStreetMap contributors",
          maxZoom: 18,
        }
      );

      tileLayer.on("tileerror", () => {
        setTileWarning(true);
      });

      tileLayer.addTo(map);
      layerGroupRef.current = L.layerGroup().addTo(map);
      leafletMapRef.current = map;
    }

    const group = layerGroupRef.current;
    if (group) {
      group.clearLayers();
      summaries.forEach((loc) => {
        const color = RISK_COLOR[loc.riskTier].hex;
        const radius = Math.max(10, Math.min(22, 8 + loc.totalComplaints * 1.1));

        const marker = L.circleMarker([loc.lat, loc.lng], {
          radius,
          color: "#FFFFFF",
          weight: 2,
          fillColor: color,
          fillOpacity: 0.9,
        });

        const tooltipEl = document.createElement("span");
        const strongEl = document.createElement("strong");
        strongEl.textContent = loc.locality;
        tooltipEl.appendChild(strongEl);
        tooltipEl.appendChild(
          document.createTextNode(
            ` (${loc.totalComplaints} complaints · ${loc.repeatPercentage}% repeat)`
          )
        );

        marker.bindTooltip(tooltipEl, { direction: "top", offset: [0, -6] });

        marker.on("click", () => {
          setSelectedLocality(loc.locality);
        });

        marker.addTo(group);
      });
    }

    return () => {
      // Keep instance alive while mounted in osm mode
    };
  }, [mapMode, summaries]);

  useEffect(() => {
    return () => {
      if (leafletMapRef.current) {
        leafletMapRef.current.remove();
        leafletMapRef.current = null;
        layerGroupRef.current = null;
      }
    };
  }, [mapMode]);

  return (
    <div className="space-y-5">
      {/* Map Controls & Legend */}
      <div className="bg-white border border-slate-200 rounded-lg px-5 py-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-4 text-xs">
          <span className="font-semibold text-slate-900">Bhopal Ward Risk Legend:</span>
          {(["critical", "high", "moderate", "resolved"] as const).map((tier) => (
            <span key={tier} className="inline-flex items-center gap-1.5 text-slate-700">
              <span
                className="h-2.5 w-2.5 rounded-full inline-block"
                style={{ backgroundColor: RISK_COLOR[tier].hex }}
              />
              <span>{RISK_COLOR[tier].label}</span>
            </span>
          ))}
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-md self-start shrink-0">
          <button
            type="button"
            onClick={() => setMapMode("osm")}
            className={`px-3 py-1 text-xs font-medium rounded transition-colors ${
              mapMode === "osm"
                ? "bg-white text-slate-900 shadow-xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            OpenStreetMap View
          </button>
          <button
            type="button"
            onClick={() => setMapMode("schematic")}
            className={`px-3 py-1 text-xs font-medium rounded transition-colors ${
              mapMode === "schematic"
                ? "bg-white text-slate-900 shadow-xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            Schematic Ward View
          </button>
        </div>
      </div>

      {tileWarning && mapMode === "osm" && (
        <div className="bg-amber-50 border border-amber-200 rounded-md px-4 py-2.5 text-xs text-amber-900 flex items-center justify-between gap-3">
          <span>
            OpenStreetMap tiles could not load in this network environment. Switch to the Schematic Ward View for uninterrupted spatial inspection.
          </span>
          <button
            type="button"
            onClick={() => setMapMode("schematic")}
            className="px-3 py-1 font-medium bg-white border border-amber-300 rounded whitespace-nowrap"
          >
            Switch to Schematic View
          </button>
        </div>
      )}

      {/* Map + Locality Inspector */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-stretch">
        <div className="xl:col-span-7 bg-white border border-slate-200 rounded-lg overflow-hidden flex flex-col">
          {mapMode === "osm" ? (
            <div ref={mapContainerRef} className="w-full h-[520px]" />
          ) : (
            <div className="relative w-full h-[520px] bg-[#EEF2F7] overflow-hidden select-none p-5">
              {/* Clean Schematic Bhopal Municipal Grid */}
              <svg
                viewBox="0 0 100 100"
                preserveAspectRatio="none"
                className="absolute inset-0 w-full h-full pointer-events-none"
              >
                {/* Upper & Shahpura lake schematic shapes */}
                <path
                  d="M 6 32 Q 16 26, 22 36 Q 15 44, 5 39 Z"
                  fill="#BFDBFE"
                  opacity="0.7"
                />
                <ellipse cx="45" cy="69" rx="4" ry="2.5" fill="#BFDBFE" opacity="0.7" />
                {/* Major arterial corridors */}
                <line x1="24" y1="34" x2="54" y2="42" stroke="#CBD5E1" strokeWidth="0.6" />
                <line x1="54" y1="42" x2="80" y2="26" stroke="#CBD5E1" strokeWidth="0.6" />
                <line x1="54" y1="42" x2="53" y2="58" stroke="#CBD5E1" strokeWidth="0.6" />
                <line x1="53" y1="58" x2="46" y2="74" stroke="#CBD5E1" strokeWidth="0.6" />
                <line x1="46" y1="74" x2="36" y2="86" stroke="#CBD5E1" strokeWidth="0.6" />
                <line x1="53" y1="58" x2="73" y2="79" stroke="#CBD5E1" strokeWidth="0.6" />
              </svg>

              <div className="relative z-10 flex items-center gap-2 text-xs font-medium text-slate-600 bg-white/90 border border-slate-200 rounded px-3 py-1.5 w-fit">
                <Layers className="h-3.5 w-3.5 text-[#2457D6]" />
                <span>Bhopal Municipal Spatial Schematic (Click any locality node)</span>
              </div>

              {summaries.map((loc) => {
                const pos = SCHEMATIC_POS[loc.locality];
                const isSelected = loc.locality === selectedLocality;
                const color = RISK_COLOR[loc.riskTier].hex;
                return (
                  <button
                    key={loc.locality}
                    type="button"
                    onClick={() => setSelectedLocality(loc.locality)}
                    style={{ left: `${pos.x}%`, top: `${pos.y}%` }}
                    className={`absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center group focus:outline-none`}
                  >
                    <span
                      className={`flex items-center justify-center rounded-full text-white font-mono text-xs font-bold border-2 transition-transform ${
                        isSelected ? "scale-115 border-slate-900" : "border-white group-hover:scale-110"
                      }`}
                      style={{
                        backgroundColor: color,
                        width: `${Math.max(30, 26 + loc.totalComplaints * 1.4)}px`,
                        height: `${Math.max(30, 26 + loc.totalComplaints * 1.4)}px`,
                      }}
                    >
                      {loc.totalComplaints}
                    </span>
                    <span
                      className={`mt-1 px-2 py-0.5 rounded text-[11px] font-medium whitespace-nowrap border ${
                        isSelected
                          ? "bg-slate-900 text-white border-slate-900"
                          : "bg-white/95 text-slate-800 border-slate-200"
                      }`}
                    >
                      {loc.locality}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {/* Quick Locality Switcher Bar */}
          <div className="px-4 py-3 border-t border-slate-200 bg-slate-50 flex flex-wrap gap-1.5">
            {summaries.map((s) => (
              <button
                key={s.locality}
                type="button"
                onClick={() => setSelectedLocality(s.locality)}
                className={`px-2.5 py-1 text-xs rounded border transition-colors whitespace-nowrap ${
                  s.locality === selectedLocality
                    ? "bg-[#101B33] text-white border-[#101B33]"
                    : "bg-white text-slate-700 border-slate-200 hover:bg-slate-100"
                }`}
              >
                {s.locality} ({s.totalComplaints})
              </button>
            ))}
          </div>
        </div>

        {/* Right: Geographic Locality Inspector */}
        {activeSummary && (
          <div className="xl:col-span-5 bg-white border border-slate-200 rounded-lg p-5 flex flex-col justify-between space-y-4">
            <div className="space-y-4">
              <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-200">
                <div>
                  <div className="flex items-center gap-2 text-xs text-slate-500">
                    <span>{activeSummary.ward}</span>
                    <span>·</span>
                    <span>{activeSummary.zone}</span>
                    <span>·</span>
                    <span className="font-mono">
                      {activeSummary.lat.toFixed(3)}, {activeSummary.lng.toFixed(3)}
                    </span>
                  </div>
                  <h3 className="font-display text-lg font-bold text-slate-900 mt-1 flex items-center gap-2">
                    <MapPin className="h-4 w-4 text-[#2457D6]" />
                    <span>{activeSummary.locality}, Bhopal</span>
                  </h3>
                </div>
                <span
                  className={`text-xs font-semibold uppercase tracking-wider ${
                    RISK_COLOR[activeSummary.riskTier].badgeText
                  }`}
                >
                  {RISK_COLOR[activeSummary.riskTier].label}
                </span>
              </div>

              {/* 3 Key Geographic Metrics */}
              <div className="grid grid-cols-3 gap-3">
                <div className="bg-[#F5F7FA] border border-slate-200/80 rounded-md p-3">
                  <div className="text-[11px] text-slate-500">Complaints</div>
                  <div className="font-mono text-xl font-bold text-slate-900 tabular-nums mt-0.5">
                    {activeSummary.totalComplaints}
                  </div>
                </div>
                <div className="bg-[#F5F7FA] border border-slate-200/80 rounded-md p-3">
                  <div className="text-[11px] text-slate-500">Repeat Rate</div>
                  <div className="font-mono text-xl font-bold text-[#DC4545] tabular-nums mt-0.5 flex items-center gap-1">
                    <Repeat className="h-3.5 w-3.5" />
                    {activeSummary.repeatPercentage}%
                  </div>
                </div>
                <div className="bg-[#F5F7FA] border border-slate-200/80 rounded-md p-3">
                  <div className="text-[11px] text-slate-500">Unresolved</div>
                  <div className="font-mono text-xl font-bold text-[#F59E0B] tabular-nums mt-0.5">
                    {activeSummary.unresolvedCount}
                  </div>
                </div>
              </div>

              {/* Assigned Department & Root Cause */}
              <div className="space-y-2.5 text-xs">
                <div className="flex justify-between py-1.5 border-b border-slate-100">
                  <span className="text-slate-500">Primary Assigned Dept</span>
                  <span className="font-medium text-slate-900">
                    {activeSummary.assignedDepartment}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block mb-1">
                    Most Common Suspected Root Cause
                  </span>
                  <p className="text-slate-800 bg-[#F5F7FA] p-3 rounded-md border border-slate-200 leading-relaxed">
                    {activeSummary.mostCommonRootCause}
                  </p>
                </div>
              </div>

              {/* Category Breakdown */}
              <div>
                <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-2">
                  Complaint Categories in {activeSummary.locality}
                </div>
                <div className="space-y-1.5">
                  {activeSummary.categoryBreakdown.map((cb) => (
                    <div key={cb.category} className="flex items-center justify-between text-xs">
                      <span className="text-slate-700">{cb.category}</span>
                      <span className="font-mono font-medium text-slate-900 tabular-nums">
                        {cb.count}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Recent Tickets in Locality */}
              <div>
                <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-2">
                  Locality Grievance Feed
                </div>
                <div className="divide-y divide-slate-100 max-h-40 overflow-y-auto border border-slate-200 rounded-md">
                  {activeSummary.complaints.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => onInspectGrievance(c.id)}
                      className="w-full px-3 py-2 text-left hover:bg-slate-50 flex items-center justify-between gap-2 text-xs"
                    >
                      <div className="min-w-0">
                        <span className="font-mono font-medium text-[#2457D6] mr-2">
                          {c.id}
                        </span>
                        <span className="text-slate-700 truncate">{c.subcategory}</span>
                      </div>
                      <StatusIndicator status={c.status} />
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {matchingCluster && (
              <button
                type="button"
                onClick={() => onAnalyzeCluster(matchingCluster.id)}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-[#2457D6] rounded-md hover:bg-[#1D46B0] transition-colors"
              >
                <ShieldAlert className="h-4 w-4" />
                <span>Analyze {activeSummary.locality} Cluster with Gemini AI</span>
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
