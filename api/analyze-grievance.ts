import { isGeminiConfigured, runRootCauseAnalysis } from "./_gemini.js";
import {
  type ApiReq,
  type ApiRes,
  checkRateLimit,
  getClientIp,
  readJsonBody,
  sanitizeUpstreamError,
  sendJson,
  validateAnalyzePayload,
} from "./_http.js";

export default async function handler(req: ApiReq, res: ApiRes) {
  if (req.method !== "POST") {
    sendJson(res, 405, { error: "Method not allowed", code: "METHOD_NOT_ALLOWED" });
    return;
  }

  if (!checkRateLimit(getClientIp(req))) {
    sendJson(res, 429, {
      error: "Too many analysis requests. Please wait a moment and try again.",
      code: "RATE_LIMITED",
      fallbackAvailable: true,
    });
    return;
  }

  try {
    const rawBody = await readJsonBody(req);
    const body = validateAnalyzePayload(rawBody);
    if (!body) {
      sendJson(res, 400, {
        error: "Invalid request payload. Provide valid primaryGrievance or clusterSummary.",
        code: "INVALID_INPUT",
      });
      return;
    }

    if (!isGeminiConfigured()) {
      sendJson(res, 503, {
        error:
          "Gemini API key is not configured on the server. Configure GEMINI_API_KEY in deployment secrets or use the Deterministic Fallback Demo Mode.",
        code: "GEMINI_UNCONFIGURED",
        fallbackAvailable: true,
      });
      return;
    }

    const result = await runRootCauseAnalysis(body);
    sendJson(res, 200, result);
  } catch (err: unknown) {
    if (err instanceof Error && err.message === "PAYLOAD_TOO_LARGE") {
      sendJson(res, 413, { error: "Payload exceeds 256KB limit.", code: "PAYLOAD_TOO_LARGE" });
      return;
    }
    if (err instanceof SyntaxError) {
      sendJson(res, 400, { error: "Malformed JSON payload.", code: "INVALID_JSON" });
      return;
    }
    const mapped = sanitizeUpstreamError(err);
    sendJson(res, mapped.status, {
      error: mapped.message,
      code: mapped.code,
      fallbackAvailable: true,
    });
  }
}
