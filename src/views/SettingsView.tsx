import { useState } from "react";
import { CheckCircle2, RotateCcw, Save, Server } from "lucide-react";
import type { SystemSettings } from "../types/grievance";

interface SettingsViewProps {
  settings: SystemSettings;
  geminiConfigured: boolean;
  onSaveSettings: (s: SystemSettings) => void;
  onResetDemoData: () => void;
}

export function SettingsView({
  settings,
  geminiConfigured,
  onSaveSettings,
  onResetDemoData,
}: SettingsViewProps) {
  const [draft, setDraft] = useState<SystemSettings>(settings);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveSettings(draft);
    setSavedNotice("System configuration updated and persisted locally.");
    setTimeout(() => setSavedNotice(null), 3500);
  };

  const handleReset = () => {
    onResetDemoData();
    setSavedNotice("Restored original 48 fictional Bhopal grievances and preventive plans.");
    setTimeout(() => setSavedNotice(null), 4000);
  };

  return (
    <div className="max-w-4xl space-y-6">
      {/* AI Engine Diagnostics (Read-Only, never asks for API key) */}
      <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-3">
        <div className="flex items-center gap-2">
          <Server className="h-4 w-4 text-[#2457D6]" />
          <h2 className="font-display text-base font-semibold text-slate-900">
            AI Engine & Runtime Mode
          </h2>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs pt-2">
          <div className="p-3.5 bg-[#F5F7FA] border border-slate-200 rounded-md space-y-1">
            <span className="text-slate-500 block">Server Gemini API Status</span>
            <span
              className={`font-semibold ${
                geminiConfigured ? "text-[#13B8A6]" : "text-amber-700"
              }`}
            >
              {geminiConfigured
                ? "Configured on Backend (gemini-4-hydrogen active)"
                : "Not Configured in Server Environment (Fallback Demo Available)"}
            </span>
            <p className="text-[11px] text-slate-500 pt-1">
              API credentials remain strictly server-side and are managed via environment secrets.
            </p>
          </div>

          <div className="p-3.5 bg-[#F5F7FA] border border-slate-200 rounded-md flex items-start justify-between gap-3">
            <div className="space-y-1">
              <span className="font-semibold text-slate-900 block">
                Force Deterministic Fallback Demo Mode
              </span>
              <p className="text-[11px] text-slate-500">
                Use deterministic heuristic rules instead of calling Gemini API during offline presentations. Outputs are explicitly labeled as Demo Fallback.
              </p>
            </div>
            <input
              type="checkbox"
              aria-label="Force deterministic offline fallback mode"
              checked={draft.preferOfflineFallback}
              onChange={(e) =>
                setDraft({ ...draft, preferOfflineFallback: e.target.checked })
              }
              className="mt-1 h-4 w-4 rounded border-slate-300"
            />
          </div>
        </div>
      </div>

      {/* SLA & Clustering Thresholds */}
      <form
        onSubmit={handleSave}
        className="bg-white border border-slate-200 rounded-lg p-5 space-y-5 text-xs"
      >
        <div>
          <h2 className="font-display text-base font-semibold text-slate-900">
            SLA & Repeat Cluster Detection Parameters
          </h2>
          <p className="text-slate-500 mt-0.5">
            Adjust departmental SLA benchmarks and recurrence clustering windows.
          </p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div>
            <label className="block font-medium text-slate-700 mb-1">
              Critical SLA (hrs)
            </label>
            <input
              type="number"
              min={6}
              max={168}
              value={draft.slaCriticalHours}
              onChange={(e) =>
                setDraft({ ...draft, slaCriticalHours: Number(e.target.value) || 24 })
              }
              className="w-full h-9 px-3 border border-slate-200 rounded-md font-mono"
            />
          </div>
          <div>
            <label className="block font-medium text-slate-700 mb-1">High SLA (hrs)</label>
            <input
              type="number"
              min={12}
              max={240}
              value={draft.slaHighHours}
              onChange={(e) =>
                setDraft({ ...draft, slaHighHours: Number(e.target.value) || 48 })
              }
              className="w-full h-9 px-3 border border-slate-200 rounded-md font-mono"
            />
          </div>
          <div>
            <label className="block font-medium text-slate-700 mb-1">
              Cluster Window (Days)
            </label>
            <input
              type="number"
              min={7}
              max={90}
              value={draft.clusterWindowDays}
              onChange={(e) =>
                setDraft({ ...draft, clusterWindowDays: Number(e.target.value) || 30 })
              }
              className="w-full h-9 px-3 border border-slate-200 rounded-md font-mono"
            />
          </div>
          <div>
            <label className="block font-medium text-slate-700 mb-1">
              Similarity Cutoff
            </label>
            <input
              type="number"
              step="0.02"
              min={0.1}
              max={0.8}
              value={draft.clusterSimilarityThreshold}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  clusterSimilarityThreshold: Number(e.target.value) || 0.24,
                })
              }
              className="w-full h-9 px-3 border border-slate-200 rounded-md font-mono"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-100">
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#DC4545] bg-red-50 border border-red-200 rounded-md hover:bg-red-100 transition-colors"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Reset Demo Dataset</span>
          </button>

          <button
            type="submit"
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#2457D6] rounded-md hover:bg-[#1D46B0] transition-colors"
          >
            <Save className="h-3.5 w-3.5" />
            <span>Save Configuration</span>
          </button>
        </div>
      </form>

      {savedNotice && (
        <div className="flex items-center gap-2 bg-teal-50 border border-teal-200 text-teal-900 rounded-md px-4 py-2.5 text-xs">
          <CheckCircle2 className="h-4 w-4 text-[#13B8A6] shrink-0" />
          <span>{savedNotice}</span>
        </div>
      )}
    </div>
  );
}
