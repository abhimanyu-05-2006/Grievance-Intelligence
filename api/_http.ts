import type { IncomingMessage, ServerResponse } from "node:http";
import type {
  AnalyzeRequestBody,
  CandidateComplaintInput,
} from "./_gemini.js";

export type ApiReq = IncomingMessage & {
  body?: unknown;
  ip?: string;
};

export type ApiRes = ServerResponse & {
  status?: (code: number) => ApiRes;
  json?: (data: unknown) => void;
};

const MAX_BODY_BYTES = 262_144; // 256 KB
const RATE_WINDOW_MS = 60_000;
const RATE_MAX_REQUESTS = 35;
const rateBuckets = new Map<string, { count: number; resetAt: number }>();

export function getClientIp(req: ApiReq): string {
  const fwd = req.headers["x-forwarded-for"];
  if (typeof fwd === "string" && fwd.length > 0) {
    return fwd.split(",")[0].trim();
  }
  return req.ip || req.socket?.remoteAddress || "unknown";
}

export function checkRateLimit(clientKey: string): boolean {
  const now = Date.now();
  if (rateBuckets.size > 1000) {
    for (const [key, bucket] of rateBuckets.entries()) {
      if (now > bucket.resetAt) {
        rateBuckets.delete(key);
      }
    }
  }
  const entry = rateBuckets.get(clientKey);
  if (!entry || now > entry.resetAt) {
    rateBuckets.set(clientKey, { count: 1, resetAt: now + RATE_WINDOW_MS });
    return true;
  }
  if (entry.count >= RATE_MAX_REQUESTS) {
    return false;
  }
  entry.count += 1;
  return true;
}

export function sendJson(res: ApiRes, statusCode: number, data: unknown) {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Cache-Control", "no-store");

  if (typeof res.status === "function") {
    const nextRes = res.status(statusCode);
    if (typeof nextRes.json === "function") {
      nextRes.json(data);
      return;
    }
  }
  res.statusCode = statusCode;
  res.setHeader("Content-Type", "application/json");
  res.end(JSON.stringify(data));
}

export async function readJsonBody(req: ApiReq): Promise<unknown> {
  if (req.body && typeof req.body === "object") return req.body;
  if (typeof req.body === "string") {
    if (Buffer.byteLength(req.body, "utf8") > MAX_BODY_BYTES) {
      throw new Error("PAYLOAD_TOO_LARGE");
    }
    return JSON.parse(req.body);
  }
  const chunks: Buffer[] = [];
  let total = 0;
  for await (const chunk of req) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    total += buf.length;
    if (total > MAX_BODY_BYTES) {
      throw new Error("PAYLOAD_TOO_LARGE");
    }
    chunks.push(buf);
  }
  const raw = Buffer.concat(chunks).toString("utf8").trim();
  return raw ? JSON.parse(raw) : undefined;
}

function cleanStr(val: unknown, maxLen: number): string {
  if (typeof val !== "string") return "";
  return val.trim().slice(0, maxLen);
}

function sanitizeCandidate(raw: unknown): CandidateComplaintInput | null {
  if (!raw || typeof raw !== "object") return null;
  const obj = raw as Record<string, unknown>;
  const id = cleanStr(obj.id, 64);
  const description = cleanStr(obj.description, 2000);
  if (!id || !description) return null;

  return {
    id,
    category: cleanStr(obj.category, 64) || "Other",
    subcategory: cleanStr(obj.subcategory, 120) || "General",
    location: cleanStr(obj.location, 80) || "Bhopal",
    department: cleanStr(obj.department, 80) || "Municipal Corporation",
    submittedAt: cleanStr(obj.submittedAt, 32),
    status: cleanStr(obj.status, 32) || "Pending",
    priority: cleanStr(obj.priority, 32) || "Medium",
    description,
    previousComplaintRef: cleanStr(obj.previousComplaintRef, 64) || undefined,
    resolutionDetails: cleanStr(obj.resolutionDetails, 1000) || undefined,
  };
}

export function validateAnalyzePayload(raw: unknown): AnalyzeRequestBody | null {
  if (!raw || typeof raw !== "object") return null;
  const obj = raw as Record<string, unknown>;
  const mode = obj.mode === "cluster" ? "cluster" : "grievance";

  const primaryGrievance = sanitizeCandidate(obj.primaryGrievance) ?? undefined;

  let clusterSummary: AnalyzeRequestBody["clusterSummary"];
  if (obj.clusterSummary && typeof obj.clusterSummary === "object") {
    const cs = obj.clusterSummary as Record<string, unknown>;
    const title = cleanStr(cs.title, 200);
    if (title) {
      clusterSummary = {
        title,
        location: cleanStr(cs.location, 80),
        department: cleanStr(cs.department, 80),
        category: cleanStr(cs.category, 64),
        complaintCount: Math.max(
          0,
          Math.min(1000, Number(cs.complaintCount) || 0)
        ),
      };
    }
  }

  if (!primaryGrievance && !clusterSummary) return null;

  const rawList = Array.isArray(obj.relatedCandidates)
    ? obj.relatedCandidates.slice(0, 18)
    : [];
  const relatedCandidates = rawList
    .map(sanitizeCandidate)
    .filter((item): item is CandidateComplaintInput => item !== null);

  return {
    mode,
    primaryGrievance,
    clusterSummary,
    relatedCandidates,
  };
}

export function validateQuickInsightPayload(raw: unknown): {
  grievance: CandidateComplaintInput;
  similarCount: number;
} | null {
  if (!raw || typeof raw !== "object") return null;
  const obj = raw as Record<string, unknown>;
  const grievance = sanitizeCandidate(obj.grievance);
  if (!grievance) return null;

  const rawCount = Number(obj.similarCount ?? 0);
  const similarCount = Number.isFinite(rawCount)
    ? Math.max(0, Math.min(500, Math.floor(rawCount)))
    : 0;

  return { grievance, similarCount };
}

export function sanitizeUpstreamError(err: unknown): {
  status: number;
  code: string;
  message: string;
} {
  const raw = err instanceof Error ? err.message : String(err);
  console.error("Gemini backend error:", raw);

  if (raw.includes("API_KEY_INVALID") || raw.includes("400")) {
    return {
      status: 502,
      code: "API_KEY_INVALID",
      message:
        "Gemini API key was rejected. Verify GEMINI_API_KEY in Settings > Secrets.",
    };
  }
  if (raw.includes("PERMISSION_DENIED") || raw.includes("403")) {
    return {
      status: 502,
      code: "PERMISSION_DENIED",
      message:
        "Gemini API access denied for this key. Check permissions in Settings > Secrets.",
    };
  }
  if (raw.includes("RESOURCE_EXHAUSTED") || raw.includes("429")) {
    return {
      status: 429,
      code: "RESOURCE_EXHAUSTED",
      message:
        "Gemini API quota temporarily exceeded. Retry shortly or use Offline Fallback Demo Mode.",
    };
  }
  if (raw.includes("503") || raw.includes("UNAVAILABLE")) {
    return {
      status: 503,
      code: "GEMINI_UNAVAILABLE",
      message:
        "Gemini model is experiencing temporary high demand. Retry shortly or use Offline Fallback Demo Mode.",
    };
  }
  return {
    status: 502,
    code: "GEMINI_API_ERROR",
    message:
      "Unable to complete Gemini analysis right now. Retry or use Offline Fallback Demo Mode.",
  };
}
