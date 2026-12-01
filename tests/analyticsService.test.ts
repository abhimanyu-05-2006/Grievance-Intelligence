import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  BHOPAL_LOCALITIES,
  INITIAL_GRIEVANCES,
  INITIAL_PREVENTIVE_PLANS,
  INITIAL_SETTINGS,
} from "../src/data/mockGrievances.ts";
import {
  CATEGORIES,
  DEPARTMENTS,
  compute30DayTrend,
  computeBeforeAfterRecurrenceData,
  computeDepartmentPerformance,
  computeLocalityGeoSummaries,
  computeOverviewMetrics,
  exportGrievancesToCsv,
  filterGrievancesByDateRange,
} from "../src/services/analyticsService.ts";
import { detectRepeatClusters } from "../src/services/similarityEngine.ts";
import type { Grievance } from "../src/types/grievance.ts";

describe("analyticsService", () => {
  const clusters = detectRepeatClusters(INITIAL_GRIEVANCES, INITIAL_SETTINGS);

  it("computes overview KPI metrics accurately", () => {
    const metrics = computeOverviewMetrics(INITIAL_GRIEVANCES, clusters);
    assert.equal(metrics.total, INITIAL_GRIEVANCES.length);
    assert.equal(metrics.resolved + metrics.pending, metrics.total);
    assert.ok(metrics.repeatComplaintRate >= 0 && metrics.repeatComplaintRate <= 100);
    assert.ok(metrics.avgResolutionHours > 0);
    assert.ok(metrics.highRiskSystemicCount >= 1);
  });

  it("computes department performance across all 6 departments", () => {
    const rows = computeDepartmentPerformance(INITIAL_GRIEVANCES, clusters);
    assert.equal(rows.length, DEPARTMENTS.length);
    for (const row of rows) {
      assert.equal(row.resolved + row.pending, row.total);
      assert.ok(row.slaComplianceRate >= 0 && row.slaComplianceRate <= 100);
      assert.ok(["Improving", "Watch", "Critical"].includes(row.trendLabel));
    }
    assert.equal(CATEGORIES.length, 6);
  });

  it("computes locality geo summaries for all configured Bhopal wards", () => {
    const summaries = computeLocalityGeoSummaries(INITIAL_GRIEVANCES, clusters);
    assert.equal(summaries.length, Object.keys(BHOPAL_LOCALITIES).length);
    for (const s of summaries) {
      assert.ok(["critical", "high", "moderate", "resolved"].includes(s.riskTier));
      assert.equal(s.complaints.length, s.totalComplaints);
    }
  });

  it("filters by date range and builds 30-day & before/after series", () => {
    const all = filterGrievancesByDateRange(INITIAL_GRIEVANCES, "all");
    const last7 = filterGrievancesByDateRange(INITIAL_GRIEVANCES, "7d");
    const last30 = filterGrievancesByDateRange(INITIAL_GRIEVANCES, "30d");
    assert.equal(all.length, INITIAL_GRIEVANCES.length);
    assert.ok(last7.length <= last30.length);
    assert.ok(last30.length <= all.length);

    const trend = compute30DayTrend(INITIAL_GRIEVANCES);
    assert.equal(trend.length, 30);

    const comparison = computeBeforeAfterRecurrenceData(INITIAL_PREVENTIVE_PLANS);
    assert.equal(comparison.length, 9);
  });

  it("neutralizes CSV formula-injection prefixes and escapes quotes on export", async () => {
    let capturedBlob: Blob | null = null;
    let clicked = false;
    let revoked = false;

    const fakeLink = {
      href: "",
      download: "",
      click: () => {
        clicked = true;
      },
    };

    const origDoc = (globalThis as Record<string, unknown>).document;
    const origCreateObjectURL = URL.createObjectURL;
    const origRevokeObjectURL = URL.revokeObjectURL;

    (globalThis as Record<string, unknown>).document = {
      createElement: () => fakeLink,
      body: {
        appendChild: () => {},
        removeChild: () => {},
      },
    };
    URL.createObjectURL = (blob: Blob | MediaSource) => {
      capturedBlob = blob as Blob;
      return "blob:test-csv";
    };
    URL.revokeObjectURL = () => {
      revoked = true;
    };

    try {
      const dangerousRow: Grievance = {
        ...INITIAL_GRIEVANCES[0],
        citizenName: '=CMD("calc")',
        description: '+SUM(1,2) "quoted" pipeline leak',
        resolutionDetails: "@HYPERLINK(evil)",
      };

      exportGrievancesToCsv([dangerousRow], "test.csv");
      assert.equal(clicked, true);
      assert.equal(revoked, true);
      assert.equal(fakeLink.download, "test.csv");
      assert.ok(capturedBlob !== null);

      const csvText = await (capturedBlob as Blob).text();
      assert.ok(csvText.includes(`"'=CMD(""calc"")"`));
      assert.ok(csvText.includes(`"'+SUM(1,2) ""quoted"" pipeline leak"`));
      assert.ok(csvText.includes(`"'@HYPERLINK(evil)"`));
    } finally {
      (globalThis as Record<string, unknown>).document = origDoc;
      URL.createObjectURL = origCreateObjectURL;
      URL.revokeObjectURL = origRevokeObjectURL;
    }
  });
});
