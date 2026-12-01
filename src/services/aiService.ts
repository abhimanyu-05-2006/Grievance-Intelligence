import type {
  GeminiAnalysisResult,
  Grievance,
  GrievancePriority,
  QuickInsightResult,
  RepeatCluster,
  StoredAIAnalysis,
} from "../types/grievance";
import { findSimilarGrievances } from "./similarityEngine";

export interface HealthStatus {
  status: string;
  geminiConfigured: boolean;
  model: string;
  timestamp: string;
}

async function safeReadJson(res: Response): Promise<{
  parsed: Record<string, unknown> | null;
  rawText: string;
}> {
  const rawText = await res.text();
  try {
    const parsed = JSON.parse(rawText) as Record<string, unknown>;
    return { parsed, rawText };
  } catch {
    return { parsed: null, rawText };
  }
}

export async function fetchApiHealth(): Promise<HealthStatus> {
  try {
    const res = await fetch("/api/health");
    if (!res.ok) throw new Error("Health check failed");
    const { parsed } = await safeReadJson(res);
    if (!parsed) throw new Error("Invalid health JSON");
    return parsed as unknown as HealthStatus;
  } catch {
    return {
      status: "offline",
      geminiConfigured: false,
      model: "gemini-4-hydrogen",
      timestamp: new Date().toISOString(),
    };
  }
}

/**
 * Deterministic fallback demo analyzer — clearly labeled as heuristic offline fallback
 * when Gemini API access is unavailable or offline demo mode is selected.
 */
export function runDeterministicFallbackAnalysis(
  target: Grievance | RepeatCluster,
  allGrievances: Grievance[],
  isCluster: boolean
): StoredAIAnalysis {
  const primary = isCluster
    ? (target as RepeatCluster).complaints[0]
    : (target as Grievance);

  const similarList = isCluster
    ? (target as RepeatCluster).complaints.slice(1).map((g) => ({ grievance: g, score: 0.85 }))
    : findSimilarGrievances(primary, allGrievances, 0.25, 10);

  const allRelated = [primary, ...similarList.map((s) => s.grievance)];
  const reopenedCount = allRelated.filter((g) => g.status === "Reopened").length;
  const pendingCount = allRelated.filter((g) => g.status !== "Resolved").length;

  const text = `${primary.category} ${primary.subcategory} ${primary.description}`.toLowerCase();

  let rootCause =
    primary.suspectedRootCause ??
    "Recurring localized service degradation requiring joint field inspection.";
  let rootCauseType: GeminiAnalysisResult["root_cause_type"] = "Operational";
  let corrective: string[] = [
    `Dispatch rapid response team to ${primary.location} (${primary.addressDetail}) within 24 hours.`,
    "Notify affected citizens of interim mitigation schedule and verify temporary restoration.",
  ];
  let preventive: string[] = [
    `Audit recurring ${primary.category} tickets in ${primary.location} over the past 30 days.`,
    "Establish a 30-day post-repair recurrence verification checklist before permanent ticket closure.",
  ];

  if (text.includes("leak") || text.includes("pipe") || text.includes("pressure") || text.includes("muddy")) {
    rootCause = `Hypothesized aging underground cast-iron distribution pipeline in ${primary.location} failing under morning hydraulic surge; localized clamp repairs are slipping.`;
    rootCauseType = "Infrastructure";
    corrective = [
      `Isolate damaged valve loop in ${primary.addressDetail} and deploy emergency potable water tankers.`,
      "Flush distribution line and run residual chlorine + turbidity water quality test.",
    ];
    preventive = [
      `Conduct acoustic leak survey across the 400m ${primary.location} feeder stretch.`,
      "Prepare capital replacement proposal for pitted cast-iron pipe sections with HDPE/DI mains.",
      "Require pressure-test sign-off and 30-day recurrence watch before closing repeat tickets.",
    ];
  } else if (text.includes("pothole") || text.includes("road") || text.includes("drain") || text.includes("culvert")) {
    rootCause = `Blocked roadside stormwater drainage in ${primary.location} causing roadbed subgrade saturation and rapid washout of cold-mix patches.`;
    rootCauseType = "Infrastructure";
    corrective = [
      `Place reflective hazard barricades and execute emergency drainage clearance at ${primary.addressDetail}.`,
      "Apply temporary stabilized aggregate fill to prevent two-wheeler skids.",
    ];
    preventive = [
      `Mechanically desilt all roadside culverts along the ${primary.location} corridor before resurfacing.`,
      "Mandate full-depth WMM + hot-mix DBM compaction testing rather than surface cold-mix patching.",
    ];
  } else if (text.includes("streetlight")) {
    rootCause = `Faulty astronomical timer relay and uninspected feeder cable moisture ingress across ${primary.location} streetlight circuit.`;
    rootCauseType = "Operational";
    corrective = [
      `Reset contactor and replace burnt MCBs in affected ${primary.location} feeder pillar.`,
      "Replace dead LED driver modules along dark stretches immediately.",
    ];
    preventive = [
      "Calibrate all feeder pillar timers and waterproof underground junction boxes.",
      "Institute automated weekly night-patrol verification with contractor SLA penalties.",
    ];
  } else if (text.includes("transformer") || text.includes("voltage") || text.includes("tripping")) {
    rootCause = `Peak afternoon commercial load exceeding 315kVA distribution transformer capacity in ${primary.location} with unbalanced phase distribution.`;
    rootCauseType = "Infrastructure";
    corrective = [
      "Rebalance R/Y/B phase loads on affected feeder and tighten overheated LT lugs.",
      "Inspect transformer oil dielectric strength and replace degraded bushings.",
    ];
    preventive = [
      `Commission an auxiliary 500kVA distribution transformer in ${primary.location}.`,
      "Install automated load-monitoring telemetry alerts at 85% rated capacity.",
    ];
  } else if (text.includes("garbage") || text.includes("waste") || text.includes("bin")) {
    rootCause = `Overloaded beat routing and 72-hour secondary bin clearance lag in ${primary.location}.`;
    rootCauseType = "Operational";
    corrective = [
      `Deploy backup sanitation tipper for immediate clearance at ${primary.addressDetail}.`,
      "Disinfect overflowing bin perimeter and clear mixed waste.",
    ];
    preventive = [
      `Split ${primary.location} collection beat into balanced morning shifts with GPS route tracking.`,
      "Upgrade secondary bin pickup frequency from 72 hours to daily clearance.",
    ];
  }

  const evidence: string[] = [
    `Primary ticket ${primary.id} (${primary.submittedAt}, ${primary.status}) in ${primary.location}: "${primary.description.slice(0, 110)}..."`,
    `${similarList.length} semantically and spatially similar grievances detected in ${primary.location} within the 30-day window.`,
  ];
  if (reopenedCount > 0) {
    evidence.push(
      `${reopenedCount} linked ticket(s) were marked Reopened after initial symptom-level repairs failed.`
    );
  }
  if (pendingCount > 0) {
    evidence.push(
      `${pendingCount} of ${allRelated.length} related complaints remain unresolved or actively escalating.`
    );
  }

  const repeatRisk: GeminiAnalysisResult["repeat_risk"] =
    similarList.length >= 4 || reopenedCount >= 2
      ? "High"
      : similarList.length >= 2
      ? "Medium"
      : "Low";

  const confidence = Math.min(92, 58 + similarList.length * 5 + reopenedCount * 4);

  return {
    targetId: target.id,
    targetType: isCluster ? "cluster" : "grievance",
    analyzedAt: new Date().toISOString(),
    source: "deterministic_fallback",
    modelLabel: "Deterministic Heuristic Fallback (Demo Mode)",
    result: {
      complaint_summary: isCluster
        ? `${allRelated.length} interconnected ${primary.category.toLowerCase()} complaints concentrated in ${primary.location} showing recurring service failure.`
        : `Citizen reports ${primary.subcategory.toLowerCase()} at ${primary.addressDetail}, ${primary.location}, linked to ${similarList.length} nearby tickets.`,
      category: primary.category,
      department: primary.department,
      severity:
        repeatRisk === "High"
          ? "Critical"
          : primary.priority,
      root_cause: rootCause,
      root_cause_type: rootCauseType,
      similar_complaints: similarList.map((s) => s.grievance.id),
      repeat_risk: repeatRisk,
      evidence,
      corrective_actions: corrective,
      preventive_actions: preventive,
      verification_required: true,
      confidence,
    },
  };
}

export interface AnalyzeResponse {
  ok: true;
  data: StoredAIAnalysis;
}

export interface AnalyzeErrorResponse {
  ok: false;
  error: string;
  code: string;
  fallbackAvailable: boolean;
}

export async function analyzeWithGeminiAPI(
  target: Grievance | RepeatCluster,
  allGrievances: Grievance[],
  isCluster: boolean
): Promise<AnalyzeResponse | AnalyzeErrorResponse> {
  const primary = isCluster
    ? (target as RepeatCluster).complaints[0]
    : (target as Grievance);

  const candidates = isCluster
    ? (target as RepeatCluster).complaints
    : [
        primary,
        ...findSimilarGrievances(primary, allGrievances, 0.16, 15).map(
          (s) => s.grievance
        ),
      ];

  const payload = {
    mode: isCluster ? "cluster" : "grievance",
    primaryGrievance: !isCluster
      ? {
          id: primary.id,
          category: primary.category,
          subcategory: primary.subcategory,
          location: primary.location,
          department: primary.department,
          submittedAt: primary.submittedAt,
          status: primary.status,
          priority: primary.priority,
          description: primary.description,
          previousComplaintRef: primary.previousComplaintRef,
          resolutionDetails: primary.resolutionDetails,
        }
      : undefined,
    clusterSummary: isCluster
      ? {
          title: (target as RepeatCluster).title,
          location: (target as RepeatCluster).location,
          department: (target as RepeatCluster).department,
          category: (target as RepeatCluster).category,
          complaintCount: (target as RepeatCluster).complaints.length,
        }
      : undefined,
    relatedCandidates: candidates.map((c) => ({
      id: c.id,
      category: c.category,
      subcategory: c.subcategory,
      location: c.location,
      department: c.department,
      submittedAt: c.submittedAt,
      status: c.status,
      priority: c.priority,
      description: c.description,
      previousComplaintRef: c.previousComplaintRef,
      resolutionDetails: c.resolutionDetails,
    })),
  };

  try {
    const res = await fetch("/api/analyze-grievance", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    const { parsed, rawText } = await safeReadJson(res);

    if (!res.ok || !parsed) {
      const serverMsg =
        typeof parsed?.error === "string"
          ? parsed.error
          : res.status === 404
          ? "Backend API route (/api/analyze-grievance) returned 404. Ensure the Node/Express server or serverless API routes are deployed with GEMINI_API_KEY."
          : `Analysis server returned HTTP ${res.status}${
              rawText ? `: ${rawText.slice(0, 120)}` : ""
            }`;
      return {
        ok: false,
        error: serverMsg,
        code: typeof parsed?.code === "string" ? parsed.code : `HTTP_${res.status}`,
        fallbackAvailable: true,
      };
    }

    if (
      !parsed.analysis ||
      typeof parsed.analysis !== "object" ||
      typeof (parsed.analysis as Record<string, unknown>).root_cause !== "string"
    ) {
      return {
        ok: false,
        error: "Analysis server returned an incomplete response payload.",
        code: "INVALID_RESPONSE",
        fallbackAvailable: true,
      };
    }

    return {
      ok: true,
      data: {
        targetId: target.id,
        targetType: isCluster ? "cluster" : "grievance",
        analyzedAt:
          typeof parsed.analyzedAt === "string"
            ? parsed.analyzedAt
            : new Date().toISOString(),
        source: "gemini",
        modelLabel:
          typeof parsed.model === "string" ? parsed.model : "gemini-4-hydrogen",
        result: parsed.analysis as GeminiAnalysisResult,
      },
    };
  } catch (err: unknown) {
    return {
      ok: false,
      error:
        err instanceof Error
          ? `Network error contacting analysis server: ${err.message}`
          : "Network error contacting analysis server.",
      code: "NETWORK_ERROR",
      fallbackAvailable: true,
    };
  }
}

export function runDeterministicQuickInsight(
  grievance: Grievance,
  allGrievances: Grievance[]
): QuickInsightResult {
  const similar = findSimilarGrievances(grievance, allGrievances, 0.25, 10);
  const text = `${grievance.category} ${grievance.subcategory} ${grievance.description}`.toLowerCase();

  let riskFactor = "Localized service backlog";
  if (text.includes("leak") || text.includes("pipe") || text.includes("pressure")) {
    riskFactor = "Aging pipeline & repeat failure";
  } else if (text.includes("pothole") || text.includes("drain") || text.includes("road")) {
    riskFactor = "Subgrade saturation & commuter safety";
  } else if (text.includes("transformer") || text.includes("voltage") || text.includes("trip")) {
    riskFactor = "Peak feeder overload & outage risk";
  } else if (text.includes("streetlight")) {
    riskFactor = "Night safety & feeder fault";
  } else if (text.includes("garbage") || text.includes("waste") || text.includes("bin")) {
    riskFactor = "Sanitation schedule gap & health risk";
  } else if (text.includes("contaminated") || text.includes("muddy") || text.includes("health")) {
    riskFactor = "Public health contamination exposure";
  }

  const assessedSeverity: GrievancePriority =
    grievance.status === "Reopened" && similar.length >= 3
      ? "Critical"
      : grievance.priority;

  const linkClause =
    similar.length > 0
      ? `with ${similar.length} similar nearby ticket${similar.length === 1 ? "" : "s"} amplifying recurrence`
      : "as a localized incident requiring timely verification";

  return {
    grievanceId: grievance.id,
    assessedSeverity,
    primaryRiskFactor: riskFactor,
    oneSentenceSummary: `Assessed as ${assessedSeverity} severity due to ${riskFactor.toLowerCase()} in ${grievance.location}, ${linkClause}.`,
    source: "deterministic_fallback",
    modelLabel: "Deterministic Fallback (Demo Mode)",
    generatedAt: new Date().toISOString(),
  };
}

export type QuickInsightResponse =
  | { ok: true; data: QuickInsightResult }
  | { ok: false; error: string; code: string; fallbackAvailable: boolean };

export async function fetchQuickAIInsight(
  grievance: Grievance,
  allGrievances: Grievance[],
  signal?: AbortSignal
): Promise<QuickInsightResponse> {
  const similar = findSimilarGrievances(grievance, allGrievances, 0.25, 12);

  try {
    const res = await fetch("/api/quick-insight", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal,
      body: JSON.stringify({
        grievance: {
          id: grievance.id,
          category: grievance.category,
          subcategory: grievance.subcategory,
          location: grievance.location,
          department: grievance.department,
          submittedAt: grievance.submittedAt,
          status: grievance.status,
          priority: grievance.priority,
          description: grievance.description,
          previousComplaintRef: grievance.previousComplaintRef,
          resolutionDetails: grievance.resolutionDetails,
        },
        similarCount: similar.length,
      }),
    });

    const { parsed, rawText } = await safeReadJson(res);
    if (!res.ok || !parsed) {
      const serverMsg =
        typeof parsed?.error === "string"
          ? parsed.error
          : res.status === 404
          ? "Backend API route (/api/quick-insight) returned 404. Deploy with Node/Express or serverless /api functions."
          : `Quick insight server returned HTTP ${res.status}${
              rawText ? `: ${rawText.slice(0, 120)}` : ""
            }`;
      return {
        ok: false,
        error: serverMsg,
        code: typeof parsed?.code === "string" ? parsed.code : `HTTP_${res.status}`,
        fallbackAvailable: true,
      };
    }

    const rawInsight = parsed.insight;
    if (
      !rawInsight ||
      typeof rawInsight !== "object" ||
      typeof (rawInsight as Record<string, unknown>).one_sentence_summary !== "string" ||
      typeof (rawInsight as Record<string, unknown>).primary_risk_factor !== "string"
    ) {
      return {
        ok: false,
        error: "Quick insight server returned an incomplete response payload.",
        code: "INVALID_RESPONSE",
        fallbackAvailable: true,
      };
    }

    const insight = rawInsight as {
      one_sentence_summary: string;
      assessed_severity: GrievancePriority;
      primary_risk_factor: string;
    };

    const validSeverities: GrievancePriority[] = ["Low", "Medium", "High", "Critical"];
    const assessedSeverity = validSeverities.includes(insight.assessed_severity)
      ? insight.assessed_severity
      : grievance.priority;

    return {
      ok: true,
      data: {
        grievanceId: grievance.id,
        oneSentenceSummary: insight.one_sentence_summary,
        assessedSeverity,
        primaryRiskFactor: insight.primary_risk_factor,
        source: "gemini",
        modelLabel:
          typeof parsed.model === "string" ? parsed.model : "gemini-4-hydrogen",
        generatedAt:
          typeof parsed.generatedAt === "string"
            ? parsed.generatedAt
            : new Date().toISOString(),
      },
    };
  } catch (err: unknown) {
    if (err instanceof DOMException && err.name === "AbortError") {
      return {
        ok: false,
        error: "Request cancelled",
        code: "ABORTED",
        fallbackAvailable: false,
      };
    }
    return {
      ok: false,
      error:
        err instanceof Error
          ? `Network error fetching quick insight: ${err.message}`
          : "Network error fetching quick insight.",
      code: "NETWORK_ERROR",
      fallbackAvailable: true,
    };
  }
}
