import assert from "node:assert/strict";
import { Readable } from "node:stream";
import { describe, it } from "node:test";
import {
  type ApiReq,
  type ApiRes,
  checkRateLimit,
  readJsonBody,
  sanitizeUpstreamError,
  validateAnalyzePayload,
  validateQuickInsightPayload,
} from "../api/_http.ts";
import analyzeHandler from "../api/analyze-grievance.ts";
import healthHandler from "../api/health.ts";
import quickInsightHandler from "../api/quick-insight.ts";

function createMockReq(options: {
  method?: string;
  body?: unknown;
  rawStream?: string;
  ip?: string;
}): ApiReq {
  const stream = options.rawStream
    ? Readable.from([Buffer.from(options.rawStream, "utf8")])
    : Readable.from([]);
  const req = stream as unknown as ApiReq;
  req.method = options.method ?? "POST";
  req.headers = {};
  req.ip = options.ip ?? "198.51.100.10";
  if (options.body !== undefined) {
    req.body = options.body;
  }
  return req;
}

function createMockRes() {
  const headers: Record<string, string> = {};
  let statusCode = 200;
  let jsonPayload: unknown = undefined;

  const res = {
    setHeader(name: string, value: string) {
      headers[name.toLowerCase()] = value;
    },
    status(code: number) {
      statusCode = code;
      return res;
    },
    json(data: unknown) {
      jsonPayload = data;
    },
    end(raw?: string) {
      if (raw) {
        try {
          jsonPayload = JSON.parse(raw);
        } catch {
          jsonPayload = raw;
        }
      }
    },
  } as unknown as ApiRes;

  return {
    res,
    get statusCode() {
      return statusCode;
    },
    get headers() {
      return headers;
    },
    get body() {
      return jsonPayload as Record<string, unknown>;
    },
  };
}

describe("API validation, rate limiting, and serverless handlers", () => {
  it("validates analyze payloads, truncates oversized strings, and caps candidate list", () => {
    assert.equal(validateAnalyzePayload(null), null);
    assert.equal(validateAnalyzePayload({}), null);

    const longDesc = "x".repeat(2500);
    const manyCandidates = Array.from({ length: 30 }, (_, i) => ({
      id: `GRV-${i}`,
      description: `Candidate description ${i}`,
    }));

    const parsed = validateAnalyzePayload({
      mode: "grievance",
      primaryGrievance: { id: "  GRV-1  ", description: longDesc },
      relatedCandidates: manyCandidates,
    });

    assert.ok(parsed !== null);
    assert.equal(parsed.primaryGrievance?.id, "GRV-1");
    assert.equal(parsed.primaryGrievance?.description.length, 2000);
    assert.equal(parsed.relatedCandidates.length, 18);
  });

  it("validates quick-insight payloads and clamps similarCount", () => {
    assert.equal(validateQuickInsightPayload({ grievance: { id: 123 } }), null);

    const parsed = validateQuickInsightPayload({
      grievance: { id: "GRV-10", description: "Water leakage" },
      similarCount: 9999,
    });
    assert.ok(parsed !== null);
    assert.equal(parsed.similarCount, 500);
  });

  it("rejects payloads larger than 256KB in readJsonBody", async () => {
    const oversized = JSON.stringify({ data: "a".repeat(270_000) });
    const req = createMockReq({ rawStream: oversized });
    await assert.rejects(() => readJsonBody(req), { message: "PAYLOAD_TOO_LARGE" });
  });

  it("sanitizes upstream Gemini SDK errors without leaking raw internals", () => {
    const origErr = console.error;
    console.error = () => {};
    try {
      const rateErr = sanitizeUpstreamError(new Error("429 RESOURCE_EXHAUSTED internal trace"));
      assert.equal(rateErr.status, 429);
      assert.equal(rateErr.code, "RESOURCE_EXHAUSTED");
      assert.ok(!rateErr.message.includes("internal trace"));

      const unavail = sanitizeUpstreamError(new Error("503 UNAVAILABLE secret-host"));
      assert.equal(unavail.status, 503);
      assert.ok(!unavail.message.includes("secret-host"));
    } finally {
      console.error = origErr;
    }
  });

  it("enforces per-IP sliding-window rate limits", () => {
    const ip = "203.0.113.77";
    for (let i = 0; i < 35; i++) {
      assert.equal(checkRateLimit(ip), true);
    }
    assert.equal(checkRateLimit(ip), false);
    assert.equal(checkRateLimit("203.0.113.78"), true);
  });

  it("health, analyze, and quick-insight handlers enforce methods, headers, and status codes", async () => {
    const healthRes = createMockRes();
    healthHandler(createMockReq({ method: "GET" }), healthRes.res);
    assert.equal(healthRes.statusCode, 200);
    assert.equal(healthRes.headers["x-content-options"] ?? healthRes.headers["x-content-type-options"], "nosniff");
    assert.equal(healthRes.headers["cache-control"], "no-store");
    assert.equal(healthRes.body.status, "ok");

    const getAnalyzeRes = createMockRes();
    await analyzeHandler(createMockReq({ method: "GET" }), getAnalyzeRes.res);
    assert.equal(getAnalyzeRes.statusCode, 405);

    const badAnalyzeRes = createMockRes();
    await analyzeHandler(
      createMockReq({ method: "POST", body: {}, ip: "198.51.100.21" }),
      badAnalyzeRes.res
    );
    assert.equal(badAnalyzeRes.statusCode, 400);
    assert.equal(badAnalyzeRes.body.code, "INVALID_INPUT");

    const badInsightRes = createMockRes();
    await quickInsightHandler(
      createMockReq({ method: "POST", body: { grievance: { id: 123 } }, ip: "198.51.100.22" }),
      badInsightRes.res
    );
    assert.equal(badInsightRes.statusCode, 400);
    assert.equal(badInsightRes.body.code, "INVALID_INPUT");

    const largeRes = createMockRes();
    await quickInsightHandler(
      createMockReq({
        method: "POST",
        rawStream: JSON.stringify({ payload: "b".repeat(270_000) }),
        ip: "198.51.100.23",
      }),
      largeRes.res
    );
    assert.equal(largeRes.statusCode, 413);
    assert.equal(largeRes.body.code, "PAYLOAD_TOO_LARGE");
  });
});
