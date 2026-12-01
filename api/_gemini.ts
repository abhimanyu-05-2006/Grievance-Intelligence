import { GoogleGenAI, ThinkingLevel, Type } from "@google/genai";

export interface CandidateComplaintInput {
  id: string;
  category: string;
  subcategory: string;
  location: string;
  department: string;
  submittedAt: string;
  status: string;
  priority: string;
  description: string;
  previousComplaintRef?: string;
  resolutionDetails?: string;
}

export interface AnalyzeRequestBody {
  mode: "grievance" | "cluster";
  primaryGrievance?: CandidateComplaintInput;
  clusterSummary?: {
    title: string;
    location: string;
    department: string;
    category: string;
    complaintCount: number;
  };
  relatedCandidates: CandidateComplaintInput[];
}

export function getGeminiApiKey(): string | undefined {
  const candidates = [process.env.GEMINI_API_KEY, process.env.GOOGLE_API_KEY];
  for (const raw of candidates) {
    const trimmed = raw?.trim();
    if (trimmed && trimmed !== "MY_GEMINI_API_KEY" && trimmed.length > 10) {
      return trimmed;
    }
  }
  return undefined;
}

export function isGeminiConfigured(): boolean {
  return Boolean(getGeminiApiKey());
}

export function getGeminiModel(): string {
  return process.env.GEMINI_MODEL?.trim() || "gemini-4-hydrogen";
}

function createGeminiClient(): GoogleGenAI {
  return new GoogleGenAI({
    apiKey: getGeminiApiKey(),
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
}

async function withRetry<T>(fn: () => Promise<T>, retries = 2): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      return await fn();
    } catch (err: unknown) {
      lastError = err;
      const msg = err instanceof Error ? err.message : String(err);
      const isTransient =
        msg.includes("503") ||
        msg.includes("UNAVAILABLE") ||
        msg.includes("high demand") ||
        msg.includes("ETIMEDOUT") ||
        msg.includes("ECONNRESET");
      if (!isTransient || attempt === retries) {
        throw err;
      }
      await new Promise((r) => setTimeout(r, 800 * Math.pow(2, attempt)));
    }
  }
  throw lastError;
}

export async function runRootCauseAnalysis(body: AnalyzeRequestBody) {
  const ai = createGeminiClient();
  const modelName = getGeminiModel();
  const candidates = Array.isArray(body.relatedCandidates)
    ? body.relatedCandidates.slice(0, 18)
    : [];

  const promptContext = {
    analysis_mode: body.mode,
    primary_grievance: body.primaryGrievance ?? null,
    cluster_summary: body.clusterSummary ?? null,
    candidate_database_records: candidates.map((c) => ({
      id: c.id,
      location: c.location,
      category: c.category,
      subcategory: c.subcategory,
      department: c.department,
      submittedAt: c.submittedAt,
      status: c.status,
      priority: c.priority,
      previousComplaintRef: c.previousComplaintRef ?? null,
      resolutionDetails: c.resolutionDetails ?? null,
      description: c.description,
    })),
  };

  const systemInstruction = `You are an expert Public Administration & Municipal Infrastructure Root-Cause Analyst advising senior city administrators in Bhopal, India.

Your task is to analyze citizen grievance data and produce a disciplined, evidence-backed root-cause intelligence assessment.

CRITICAL ANALYTICAL RULES:
1. Never present AI-inferred root causes as confirmed facts. Clearly frame the root_cause as a technical hypothesis requiring field verification (set verification_required = true unless physical inspection is explicitly recorded in resolutionDetails).
2. Strictly ground every item in "evidence" on observed records (complaint IDs, dates, localities, repeated failures, reopened statuses, failed temporary fixes).
3. In "similar_complaints", return ONLY exact complaint IDs (e.g., "GRV-2026-1042") from the provided candidate_database_records that share the same underlying systemic issue or spatial/operational pattern.
4. "corrective_actions" must address immediate citizen relief (e.g., temporary tanker dispatch, emergency bypass repair).
5. "preventive_actions" must address the systemic root cause so the complaint stops recurring (e.g., pressure-zone audit, aging cast-iron main replacement, preventive maintenance schedule).
6. Confidence score (0-100) must reflect the strength and volume of corroborating evidence (e.g., 1 isolated ticket = 55-68; 5+ clustered tickets with reopened fixes = 82-93).`;

  const response = await withRetry(() =>
    ai.models.generateContent({
      model: modelName,
    contents: `Analyze the following grievance context and candidate database records:\n\n${JSON.stringify(
      promptContext,
      null,
      2
    )}`,
    config: {
      systemInstruction,
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          complaint_summary: {
            type: Type.STRING,
            description:
              "Concise executive summary extracting the real operational/infrastructure problem from citizen descriptions.",
          },
          category: {
            type: Type.STRING,
            description:
              "One of: Water Supply, Road Damage, Electricity, Sanitation, Public Services, Other",
          },
          department: {
            type: Type.STRING,
            description:
              "Responsible department: Municipal Corporation, Water Supply, Electricity, Public Health, Roads & Infrastructure, or Sanitation",
          },
          severity: {
            type: Type.STRING,
            description: "One of: Low, Medium, High, Critical",
          },
          root_cause: {
            type: Type.STRING,
            description:
              "Likely underlying systemic root cause (framed clearly as a hypothesis requiring verification).",
          },
          root_cause_type: {
            type: Type.STRING,
            description:
              "One of: Infrastructure, Operational, Administrative, Policy, Resource",
          },
          similar_complaints: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description:
              "Exact complaint IDs from candidate_database_records that are semantically or systemically linked.",
          },
          repeat_risk: {
            type: Type.STRING,
            description: "One of: Low, Medium, High",
          },
          evidence: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description:
              "Specific observed evidence points citing ticket IDs, locations, dates, and recurrence patterns.",
          },
          corrective_actions: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: "Immediate symptom-relief actions.",
          },
          preventive_actions: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: "Systemic preventive measures to stop repeat complaints.",
          },
          verification_required: {
            type: Type.BOOLEAN,
            description:
              "Whether field engineering/administrative verification is required before confirming the root cause.",
          },
          confidence: {
            type: Type.INTEGER,
            description: "Confidence estimate from 0 to 100.",
          },
        },
        required: [
          "complaint_summary",
          "category",
          "department",
          "severity",
          "root_cause",
          "root_cause_type",
          "similar_complaints",
          "repeat_risk",
          "evidence",
          "corrective_actions",
          "preventive_actions",
          "verification_required",
          "confidence",
        ],
      },
    },
  }));

  const rawText = (response.text ?? "").trim();
  if (!rawText) {
    throw new Error("EMPTY_MODEL_RESPONSE");
  }

  return {
    source: "gemini" as const,
    model: modelName,
    analyzedAt: new Date().toISOString(),
    analysis: JSON.parse(rawText),
  };
}

export async function runQuickInsight(
  g: CandidateComplaintInput,
  similarCount: number
) {
  const ai = createGeminiClient();
  const modelName = getGeminiModel();

  const response = await withRetry(() =>
    ai.models.generateContent({
      model: modelName,
    contents: `Provide a single-sentence risk insight for this municipal grievance:\n${JSON.stringify(
      {
        id: g.id,
        category: g.category,
        subcategory: g.subcategory,
        location: g.location,
        department: g.department,
        status: g.status,
        priority: g.priority,
        previousComplaintRef: g.previousComplaintRef ?? null,
        nearbySimilarTicketsCount: similarCount,
        description: g.description,
      },
      null,
      2
    )}`,
    config: {
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      systemInstruction:
        "You are a concise municipal risk analyst. Output strictly ONE clear, factual sentence summarizing both the grievance's severity and its primary risk factor (e.g., repeat recurrence, infrastructure fatigue, public health exposure, or SLA breach). Never fabricate confirmed root causes; frame inferred risks carefully.",
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          one_sentence_summary: {
            type: Type.STRING,
            description:
              "Exactly one concise sentence stating the grievance's severity and primary risk factor.",
          },
          assessed_severity: {
            type: Type.STRING,
            description: "One of: Low, Medium, High, Critical",
          },
          primary_risk_factor: {
            type: Type.STRING,
            description: "Short 3-6 word label naming the primary risk factor.",
          },
        },
        required: [
          "one_sentence_summary",
          "assessed_severity",
          "primary_risk_factor",
        ],
      },
    },
  }));

  const rawText = (response.text ?? "").trim();
  if (!rawText) {
    throw new Error("EMPTY_MODEL_RESPONSE");
  }

  return {
    source: "gemini" as const,
    model: modelName,
    generatedAt: new Date().toISOString(),
    insight: JSON.parse(rawText),
  };
}
