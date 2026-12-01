import dotenv from "dotenv";
import express from "express";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import {
  getGeminiModel,
  isGeminiConfigured,
  runQuickInsight,
  runRootCauseAnalysis,
} from "./api/_gemini.ts";
import {
  checkRateLimit,
  getClientIp,
  sanitizeUpstreamError,
  validateAnalyzePayload,
  validateQuickInsightPayload,
} from "./api/_http.ts";

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

async function startServer() {
  const app = express();
  app.set("trust proxy", 1);
  app.disable("x-powered-by");

  // Baseline security headers (iframe-compatible for AI Studio preview)
  app.use((_req, res, next) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
    res.setHeader(
      "Permissions-Policy",
      "camera=(), microphone=(), geolocation=()"
    );
    next();
  });

  app.use(express.json({ limit: "256kb" }));

  app.get("/api/health", (_req, res) => {
    res.setHeader("Cache-Control", "no-store");
    res.json({
      status: "ok",
      geminiConfigured: isGeminiConfigured(),
      model: getGeminiModel(),
      timestamp: new Date().toISOString(),
    });
  });

  app.post("/api/analyze-grievance", async (req, res) => {
    res.setHeader("Cache-Control", "no-store");

    if (!checkRateLimit(getClientIp(req))) {
      res.status(429).json({
        error: "Too many analysis requests. Please wait a moment and try again.",
        code: "RATE_LIMITED",
        fallbackAvailable: true,
      });
      return;
    }

    const body = validateAnalyzePayload(req.body);
    if (!body) {
      res.status(400).json({
        error: "Invalid request payload. Provide valid primaryGrievance or clusterSummary.",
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
      const result = await runRootCauseAnalysis(body);
      res.json(result);
    } catch (err: unknown) {
      const mapped = sanitizeUpstreamError(err);
      res.status(mapped.status).json({
        error: mapped.message,
        code: mapped.code,
        fallbackAvailable: true,
      });
    }
  });

  app.post("/api/quick-insight", async (req, res) => {
    res.setHeader("Cache-Control", "no-store");

    if (!checkRateLimit(getClientIp(req))) {
      res.status(429).json({
        error: "Too many insight requests. Please wait a moment and try again.",
        code: "RATE_LIMITED",
        fallbackAvailable: true,
      });
      return;
    }

    const parsed = validateQuickInsightPayload(req.body);
    if (!parsed) {
      res.status(400).json({
        error: "Invalid request payload. Provide valid grievance details.",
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
      const result = await runQuickInsight(parsed.grievance, parsed.similarCount);
      res.json(result);
    } catch (err: unknown) {
      const mapped = sanitizeUpstreamError(err);
      res.status(mapped.status).json({
        error: mapped.message,
        code: mapped.code,
        fallbackAvailable: true,
      });
    }
  });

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
