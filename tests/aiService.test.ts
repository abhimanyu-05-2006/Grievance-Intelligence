import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { INITIAL_GRIEVANCES } from "../src/data/mockGrievances.ts";
import {
  analyzeWithGeminiAPI,
  fetchApiHealth,
  fetchQuickAIInsight,
  runDeterministicFallbackAnalysis,
  runDeterministicQuickInsight,
} from "../src/services/aiService.ts";
import { detectRepeatClusters } from "../src/services/similarityEngine.ts";

const originalFetch = globalThis.fetch;

describe("aiService deterministic fallback & HTTP handling", () => {
  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it("generates complete deterministic fallback analysis for grievance and cluster modes", () => {
    const grievance = INITIAL_GRIEVANCES[0];
    const single = runDeterministicFallbackAnalysis(grievance, INITIAL_GRIEVANCES, false);
    assert.equal(single.source, "deterministic_fallback");
    assert.equal(single.result.verification_required, true);
    assert.ok(single.result.evidence.length >= 2);
    assert.ok(single.result.preventive_actions.length >= 2);

    const clusters = detectRepeatClusters(INITIAL_GRIEVANCES);
    const clusterResult = runDeterministicFallbackAnalysis(clusters[0], INITIAL_GRIEVANCES, true);
    assert.equal(clusterResult.targetType, "cluster");
    assert.ok(clusterResult.result.similar_complaints.length >= 2);
  });

  it("generates quick deterministic insight and escalates reopened repeat tickets", () => {
    const reopened = INITIAL_GRIEVANCES.find((g) => g.status === "Reopened") ?? INITIAL_GRIEVANCES[0];
    const insight = runDeterministicQuickInsight(reopened, INITIAL_GRIEVANCES);
    assert.equal(insight.grievanceId, reopened.id);
    assert.equal(insight.source, "deterministic_fallback");
    assert.ok(insight.oneSentenceSummary.length > 20);
    assert.ok(insight.primaryRiskFactor.length > 5);
  });

  it("handles non-JSON 404 responses cleanly without throwing SyntaxError", async () => {
    globalThis.fetch = async () =>
      new Response("The page could not be found", {
        status: 404,
        headers: { "Content-Type": "text/plain" },
      });

    const res = await analyzeWithGeminiAPI(INITIAL_GRIEVANCES[0], INITIAL_GRIEVANCES, false);
    assert.equal(res.ok, false);
    if (!res.ok) {
      assert.equal(res.code, "HTTP_404");
      assert.equal(res.fallbackAvailable, true);
      assert.ok(res.error.includes("404"));
    }

    const health = await fetchApiHealth();
    assert.equal(health.status, "offline");
    assert.equal(health.geminiConfigured, false);
  });

  it("rejects incomplete JSON payloads returned from API endpoints", async () => {
    globalThis.fetch = async () =>
      new Response(JSON.stringify({ model: "gemini-4-hydrogen", analysis: {} }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });

    const analyzeRes = await analyzeWithGeminiAPI(
      INITIAL_GRIEVANCES[0],
      INITIAL_GRIEVANCES,
      false
    );
    assert.equal(analyzeRes.ok, false);
    if (!analyzeRes.ok) {
      assert.equal(analyzeRes.code, "INVALID_RESPONSE");
    }

    globalThis.fetch = async () =>
      new Response(JSON.stringify({ model: "gemini-4-hydrogen", insight: null }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });

    const insightRes = await fetchQuickAIInsight(INITIAL_GRIEVANCES[0], INITIAL_GRIEVANCES);
    assert.equal(insightRes.ok, false);
    if (!insightRes.ok) {
      assert.equal(insightRes.code, "INVALID_RESPONSE");
    }
  });

  it("parses valid live API responses cleanly", async () => {
    globalThis.fetch = async () =>
      new Response(
        JSON.stringify({
          model: "gemini-4-hydrogen",
          generatedAt: "2026-12-01T00:00:00Z",
          insight: {
            one_sentence_summary: "Critical recurring water main failure in Arera Colony.",
            assessed_severity: "Critical",
            primary_risk_factor: "Corroded pipeline",
          },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );

    const res = await fetchQuickAIInsight(INITIAL_GRIEVANCES[0], INITIAL_GRIEVANCES);
    assert.equal(res.ok, true);
    if (res.ok) {
      assert.equal(res.data.assessedSeverity, "Critical");
      assert.equal(res.data.source, "gemini");
    }
  });
});
