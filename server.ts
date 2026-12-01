import dotenv from "dotenv";
import express from "express";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenAI, ThinkingLevel, Type } from "@google/genai";

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

interface CandidateComplaintInput {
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

interface AnalyzeRequestBody {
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

function getGeminiApiKey(): string | undefined {
  const candidates = [process.env.GEMINI_API_KEY, process.env.GOOGLE_API_KEY];
  for (const raw of candidates) {
    const trimmed = raw?.trim();
    if (trimmed && trimmed !== "MY_GEMINI_API_KEY" && trimmed.length > 10) {
      return trimmed;
    }
  }
  return undefined;
}

function isGeminiConfigured(): boolean {
  return Boolean(getGeminiApiKey());
}

function getGeminiModel(): string {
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

async function startServer() {
  const app = express();
  app.use(express.json({ limit: "1mb" }));

  // Health & API availability check (never exposes secret values)
  app.get("/api/health", (_req, res) => {
    res.json({
      status: "ok",
      geminiConfigured: isGeminiConfigured(),
      model: getGeminiModel(),
      timestamp: new Date().toISOString(),
    });
  });

  // Real Gemini Root-Cause Analysis endpoint
  app.post("/api/analyze-grievance", async (req, res) => {
    const body = req.body as AnalyzeRequestBody | undefined;
    if (!body || (!body.primaryGrievance && !body.clusterSummary)) {
      res.status(400).json({
        error: "Invalid request payload. Provide primaryGrievance or clusterSummary.",
        code: "INVALID_INPUT",
      });
      return;
    }

    if (!isGeminiConfigured()) {
      res.status(503).json({
        error:
          "Gemini API key is not configured on the server. Configure GEMINI_API_KEY in Settings > Secrets or use the Deterministic Fallback Demo Mode.",
        code: "GEMINI_UNCONFIGURED",
        fallbackAvailable: true,
      });
      return;
    }

    try {
      const ai = createGeminiClient();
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

      const modelName = getGeminiModel();
      const response = await ai.models.generateContent({
        model: modelName,
        contents: `Analyze the following grievance context and candidate database records:\n\n${JSON.stringify(
          promptContext,
          null,
          2
        )}`,
        config: {
          systemInstruction,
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
                description:
                  "Systemic preventive measures to stop repeat complaints.",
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
      });

      const rawText = (response.text ?? "").trim();
      if (!rawText) {
        res.status(502).json({
          error: "Gemini returned an empty response.",
          code: "EMPTY_MODEL_RESPONSE",
          fallbackAvailable: true,
        });
        return;
      }

      const parsed = JSON.parse(rawText);
      res.json({
        source: "gemini",
        model: modelName,
        analyzedAt: new Date().toISOString(),
        analysis: parsed,
      });
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : "Unknown error calling Gemini API";
      console.error("Gemini analysis error:", message);
      res.status(502).json({
        error: `Gemini API request failed: ${message}`,
        code: "GEMINI_API_ERROR",
        fallbackAvailable: true,
      });
    }
  });

  // Fast single-sentence Quick AI Insight endpoint
  app.post("/api/quick-insight", async (req, res) => {
    const body = req.body as
      | {
          grievance?: CandidateComplaintInput;
          similarCount?: number;
        }
      | undefined;

    if (!body?.grievance || !body.grievance.id || !body.grievance.description) {
      res.status(400).json({
        error: "Invalid request payload. Provide grievance details.",
        code: "INVALID_INPUT",
      });
      return;
    }

    if (!isGeminiConfigured()) {
      res.status(503).json({
        error:
          "Gemini API key is not configured on the server. Use Offline Fallback Demo or configure GEMINI_API_KEY.",
        code: "GEMINI_UNCONFIGURED",
        fallbackAvailable: true,
      });
      return;
    }

    try {
      const ai = createGeminiClient();
      const modelName = getGeminiModel();
      const g = body.grievance;
      const similarCount = Number(body.similarCount ?? 0);

      const response = await ai.models.generateContent({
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
      });

      const rawText = (response.text ?? "").trim();
      if (!rawText) {
        res.status(502).json({
          error: "Gemini returned an empty quick insight.",
          code: "EMPTY_MODEL_RESPONSE",
          fallbackAvailable: true,
        });
        return;
      }

      const parsed = JSON.parse(rawText);
      res.json({
        source: "gemini",
        model: modelName,
        generatedAt: new Date().toISOString(),
        insight: parsed,
      });
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : "Unknown error calling Gemini API";
      console.error("Quick insight error:", message);
      res.status(502).json({
        error: `Gemini API request failed: ${message}`,
        code: "GEMINI_API_ERROR",
        fallbackAvailable: true,
      });
    }
  });

  // Mount Vite middleware in development or serve dist in production
  const isProd = process.env.NODE_ENV === "production";
  if (!isProd) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, "dist");
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get("*", (_req, res) => {
        res.sendFile(path.join(distPath, "index.html"));
      });
    }
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(
      `Grievance Intelligence server running on http://0.0.0.0:${PORT} (Gemini configured: ${isGeminiConfigured()})`
    );
  });
}

startServer();
