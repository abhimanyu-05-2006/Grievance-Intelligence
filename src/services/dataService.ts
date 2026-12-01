import {
  INITIAL_GRIEVANCES,
  INITIAL_PREVENTIVE_PLANS,
  INITIAL_SETTINGS,
} from "../data/mockGrievances";
import type {
  Grievance,
  PreventiveActionPlan,
  StoredAIAnalysis,
  SystemSettings,
} from "../types/grievance";

const KEYS = {
  grievances: "grv_intel_v1_grievances",
  plans: "grv_intel_v1_plans",
  analyses: "grv_intel_v1_analyses",
  settings: "grv_intel_v1_settings",
};

function safeRead<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeWrite<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export const dataService = {
  loadGrievances(): Grievance[] {
    const stored = safeRead<Grievance[] | null>(KEYS.grievances, null);
    if (stored && Array.isArray(stored) && stored.length > 0) {
      return stored;
    }
    safeWrite(KEYS.grievances, INITIAL_GRIEVANCES);
    return INITIAL_GRIEVANCES;
  },

  saveGrievances(items: Grievance[]): void {
    safeWrite(KEYS.grievances, items);
  },

  loadPlans(): PreventiveActionPlan[] {
    const stored = safeRead<PreventiveActionPlan[] | null>(KEYS.plans, null);
    if (stored && Array.isArray(stored)) {
      return stored;
    }
    safeWrite(KEYS.plans, INITIAL_PREVENTIVE_PLANS);
    return INITIAL_PREVENTIVE_PLANS;
  },

  savePlans(plans: PreventiveActionPlan[]): void {
    safeWrite(KEYS.plans, plans);
  },

  loadAnalyses(): Record<string, StoredAIAnalysis> {
    return safeRead<Record<string, StoredAIAnalysis>>(KEYS.analyses, {});
  },

  saveAnalyses(map: Record<string, StoredAIAnalysis>): void {
    safeWrite(KEYS.analyses, map);
  },

  loadSettings(): SystemSettings {
    return safeRead<SystemSettings>(KEYS.settings, INITIAL_SETTINGS);
  },

  saveSettings(settings: SystemSettings): void {
    safeWrite(KEYS.settings, settings);
  },

  resetAllDemoData(): {
    grievances: Grievance[];
    plans: PreventiveActionPlan[];
    analyses: Record<string, StoredAIAnalysis>;
    settings: SystemSettings;
  } {
    safeWrite(KEYS.grievances, INITIAL_GRIEVANCES);
    safeWrite(KEYS.plans, INITIAL_PREVENTIVE_PLANS);
    safeWrite(KEYS.analyses, {});
    safeWrite(KEYS.settings, INITIAL_SETTINGS);
    return {
      grievances: INITIAL_GRIEVANCES,
      plans: INITIAL_PREVENTIVE_PLANS,
      analyses: {},
      settings: INITIAL_SETTINGS,
    };
  },
};
