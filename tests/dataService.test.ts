import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";
import {
  INITIAL_GRIEVANCES,
  INITIAL_PREVENTIVE_PLANS,
  INITIAL_SETTINGS,
} from "../src/data/mockGrievances.ts";
import { dataService } from "../src/services/dataService.ts";

function installMemoryStorage() {
  const store = new Map<string, string>();
  const mockStorage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => {
      store.set(k, String(v));
    },
    removeItem: (k: string) => {
      store.delete(k);
    },
    clear: () => store.clear(),
  };
  (globalThis as Record<string, unknown>).localStorage = mockStorage;
  return store;
}

describe("dataService persistence & schema validation", () => {
  let store: Map<string, string>;

  beforeEach(() => {
    store = installMemoryStorage();
  });

  it("seeds initial data and round-trips valid state", () => {
    const grievances = dataService.loadGrievances();
    assert.equal(grievances.length, INITIAL_GRIEVANCES.length);

    const plans = dataService.loadPlans();
    assert.equal(plans.length, INITIAL_PREVENTIVE_PLANS.length);

    const settings = dataService.loadSettings();
    assert.deepEqual(settings, INITIAL_SETTINGS);

    const updatedSettings = { ...INITIAL_SETTINGS, preferOfflineFallback: true };
    dataService.saveSettings(updatedSettings);
    assert.equal(dataService.loadSettings().preferOfflineFallback, true);
  });

  it("rejects tampered or malformed JSON in localStorage and recovers safely", () => {
    store.set("grv_intel_v1_grievances", "{not-valid-json");
    assert.equal(dataService.loadGrievances().length, INITIAL_GRIEVANCES.length);

    store.set("grv_intel_v1_grievances", JSON.stringify([{ corrupted: true }]));
    assert.equal(dataService.loadGrievances().length, INITIAL_GRIEVANCES.length);

    store.set("grv_intel_v1_plans", JSON.stringify([{ id: 123 }, { bad: true }]));
    assert.deepEqual(dataService.loadPlans(), []);

    store.set("grv_intel_v1_settings", JSON.stringify({ slaCriticalHours: "bad" }));
    assert.deepEqual(dataService.loadSettings(), INITIAL_SETTINGS);

    store.set(
      "grv_intel_v1_analyses",
      JSON.stringify({
        badKey: { wrong: "shape" },
        goodKey: {
          targetId: "GRV-1",
          targetType: "grievance",
          analyzedAt: "2026-11-30T10:00:00Z",
          source: "gemini",
          modelLabel: "gemini-4-hydrogen",
          result: { root_cause: "Corroded pipe" },
        },
      })
    );
    const analyses = dataService.loadAnalyses();
    assert.equal(analyses.badKey, undefined);
    assert.equal(analyses.goodKey.result.root_cause, "Corroded pipe");
  });

  it("resets all demo data cleanly", () => {
    dataService.saveSettings({ ...INITIAL_SETTINGS, preferOfflineFallback: true });
    const reset = dataService.resetAllDemoData();
    assert.equal(reset.grievances.length, INITIAL_GRIEVANCES.length);
    assert.equal(reset.plans.length, INITIAL_PREVENTIVE_PLANS.length);
    assert.deepEqual(reset.analyses, {});
    assert.equal(reset.settings.preferOfflineFallback, false);
  });
});
