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

function isValidGrievance(item: unknown): item is Grievance {
  if (!item || typeof item !== "object") return false;
  const g = item as Record<string, unknown>;
  return (
    typeof g.id === "string" &&
    typeof g.citizenName === "string" &&
    typeof g.description === "string" &&
    typeof g.category === "string" &&
    typeof g.location === "string" &&
    typeof g.department === "string" &&
    typeof g.submittedAt === "string" &&
    typeof g.status === "string" &&
    typeof g.priority === "string" &&
    Array.isArray(g.notes)
  );
}

function isValidPlan(item: unknown): item is PreventiveActionPlan {
  if (!item || typeof item !== "object") return false;
  const p = item as Record<string, unknown>;
  return (
    typeof p.id === "string" &&
    typeof p.problemTitle === "string" &&
    typeof p.responsibleDepartment === "string" &&
    typeof p.status === "string" &&
    Array.isArray(p.steps) &&
    Array.isArray(p.supportingComplaintIds)
  );
}

function isValidSettings(item: unknown): item is SystemSettings {
  if (!item || typeof item !== "object") return false;
  const s = item as Record<string, unknown>;
  return (
    typeof s.slaCriticalHours === "number" &&
    typeof s.slaHighHours === "number" &&
    typeof s.clusterWindowDays === "number" &&
    typeof s.clusterSimilarityThreshold === "number" &&
    typeof s.preferOfflineFallback === "boolean"
  );
}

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
    const stored = safeRead<unknown>(KEYS.grievances, null);
    if (Array.isArray(stored)) {
      const valid = stored.filter(isValidGrievance);
      if (valid.length > 0) return valid;
    }
    safeWrite(KEYS.grievances, INITIAL_GRIEVANCES);
    return INITIAL_GRIEVANCES;
  },

  saveGrievances(items: Grievance[]): void {
    safeWrite(KEYS.grievances, items);
  },

  loadPlans(): PreventiveActionPlan[] {
    const stored = safeRead<unknown>(KEYS.plans, null);
    if (Array.isArray(stored)) {
      return stored.filter(isValidPlan);
    }
    safeWrite(KEYS.plans, INITIAL_PREVENTIVE_PLANS);
    return INITIAL_PREVENTIVE_PLANS;
  },

  savePlans(plans: PreventiveActionPlan[]): void {
    safeWrite(KEYS.plans, plans);
  },

  loadAnalyses(): Record<string, StoredAIAnalysis> {
    const stored = safeRead<unknown>(KEYS.analyses, {});
    if (!stored || typeof stored !== "object" || Array.isArray(stored)) {
      return {};
    }
    const clean: Record<string, StoredAIAnalysis> = {};
    for (const [k, v] of Object.entries(stored as Record<string, unknown>)) {
      if (
        v &&
        typeof v === "object" &&
        typeof (v as StoredAIAnalysis).targetId === "string" &&
        (v as StoredAIAnalysis).result &&
        typeof (v as StoredAIAnalysis).result.root_cause === "string"
      ) {
        clean[k] = v as StoredAIAnalysis;
      }
    }
    return clean;
  },

  saveAnalyses(map: Record<string, StoredAIAnalysis>): void {
    safeWrite(KEYS.analyses, map);
  },

  loadSettings(): SystemSettings {
    const stored = safeRead<unknown>(KEYS.settings, null);
    if (isValidSettings(stored)) {
      return stored;
    }
    return INITIAL_SETTINGS;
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
