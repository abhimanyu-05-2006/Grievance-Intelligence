import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { INITIAL_GRIEVANCES, INITIAL_SETTINGS } from "../src/data/mockGrievances.ts";
import {
  computeGrievanceSimilarity,
  detectRepeatClusters,
  findSimilarGrievances,
  tokenize,
} from "../src/services/similarityEngine.ts";
import type { Grievance } from "../src/types/grievance.ts";

describe("similarityEngine", () => {
  it("normalizes domain synonyms and filters stopwords", () => {
    const tokens = tokenize("Main pipeline leakage near the Bhopal colony causing muddy trickle");
    assert.ok(tokens.includes("pipe"));
    assert.ok(tokens.includes("leak"));
    assert.ok(tokens.includes("contaminated"));
    assert.ok(tokens.includes("pressure"));
    assert.ok(!tokens.includes("the"));
    assert.ok(!tokens.includes("bhopal"));
  });

  it("computes self-similarity of 1 and scores related tickets higher than unrelated ones", () => {
    const target = INITIAL_GRIEVANCES[0];
    assert.equal(computeGrievanceSimilarity(target, target), 1);

    const sameDomain: Grievance = {
      ...target,
      id: "GRV-TEST-SAME",
      previousComplaintRef: target.id,
    };
    const unrelated: Grievance = {
      ...target,
      id: "GRV-TEST-DIFF",
      category: "Electricity",
      subcategory: "Transformer Overload",
      location: "MP Nagar",
      description: "Transformer tripping due to commercial peak load.",
      suspectedRootCause: undefined,
      previousComplaintRef: undefined,
    };

    const relatedScore = computeGrievanceSimilarity(target, sameDomain);
    const unrelatedScore = computeGrievanceSimilarity(target, unrelated);
    assert.ok(relatedScore > 0.75, `expected high score, got ${relatedScore}`);
    assert.ok(relatedScore > unrelatedScore);
  });

  it("finds similar grievances excluding self and sorted descending", () => {
    const target = INITIAL_GRIEVANCES[0];
    const matches = findSimilarGrievances(target, INITIAL_GRIEVANCES, 0.25, 5);
    assert.ok(matches.length > 0 && matches.length <= 5);
    assert.ok(matches.every((m) => m.grievance.id !== target.id));
    assert.ok(matches.every((m) => m.score >= 0.25));
    for (let i = 1; i < matches.length; i++) {
      assert.ok(matches[i - 1].score >= matches[i].score);
    }
  });

  it("detects systemic repeat clusters sorted by risk score with valid timelines", () => {
    const clusters = detectRepeatClusters(INITIAL_GRIEVANCES, INITIAL_SETTINGS);
    assert.ok(clusters.length >= 3, "expected multiple clusters in demo dataset");

    for (let i = 0; i < clusters.length; i++) {
      const c = clusters[i];
      assert.ok(c.complaints.length >= 3);
      assert.ok(c.riskScore >= 0 && c.riskScore <= 100);
      const timelineTotal = c.timelineCounts.reduce((sum, b) => sum + b.count, 0);
      assert.equal(timelineTotal, c.complaints.length);
      if (i > 0) {
        assert.ok(clusters[i - 1].riskScore >= c.riskScore);
      }
    }
  });
});
