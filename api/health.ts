import { getGeminiModel, isGeminiConfigured } from "./_gemini.js";
import { type ApiReq, type ApiRes, sendJson } from "./_http.js";

export default function handler(_req: ApiReq, res: ApiRes) {
  sendJson(res, 200, {
    status: "ok",
    geminiConfigured: isGeminiConfigured(),
    model: getGeminiModel(),
    timestamp: new Date().toISOString(),
  });
}
