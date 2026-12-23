import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { resetRateLimitBuckets } from "@/lib/rate-limit";

vi.mock("@/lib/ai", () => ({
  isAiConfigured: vi.fn().mockReturnValue(true),
}));

vi.mock("@/lib/nvidia", () => ({
  nvidiaJsonCompletion: vi.fn(),
  extractJsonFromReply: vi.fn(),
}));

import { POST as ttsPost } from "@/app/api/tts/route";
import { POST as speakPost } from "@/app/api/speak/route";
import { POST as liveDatesPost } from "@/app/api/exams/live-dates/route";

function makeRequest(url: string, body: any = {}): any {
  return new Request(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("rate limiting on /api/tts", () => {
  beforeEach(() => {
    resetRateLimitBuckets();
    vi.clearAllMocks();
  });

  it("returns 429 after exceeding 30 requests per minute", async () => {
    // Make 30 requests (all should pass rate limit, though they may fail validation)
    for (let i = 0; i < 30; i++) {
      const res = await ttsPost(makeRequest("http://localhost/api/tts", {}));
      // Should not be 429 (may be 400 for invalid body, but not rate limited)
      expect(res.status).not.toBe(429);
    }

    // 31st request should be rate limited
    const res = await ttsPost(makeRequest("http://localhost/api/tts", {}));
    expect(res.status).toBe(429);
    const json = await res.json();
    expect(json.error.code).toBe("rate_limited");
  });
});

describe("rate limiting on /api/speak", () => {
  beforeEach(() => {
    resetRateLimitBuckets();
    vi.clearAllMocks();
  });

  it("returns 429 after exceeding 30 requests per minute", async () => {
    for (let i = 0; i < 30; i++) {
      const res = await speakPost(makeRequest("http://localhost/api/speak", {}));
      expect(res.status).not.toBe(429);
    }

    const res = await speakPost(makeRequest("http://localhost/api/speak", {}));
    expect(res.status).toBe(429);
    const json = await res.json();
    expect(json.error.code).toBe("rate_limited");
  });
});

describe("rate limiting on /api/exams/live-dates", () => {
  beforeEach(() => {
    resetRateLimitBuckets();
    vi.clearAllMocks();
  });

  it("returns 429 after exceeding 10 requests per minute", async () => {
    for (let i = 0; i < 10; i++) {
      const res = await liveDatesPost(makeRequest("http://localhost/api/exams/live-dates", {}));
      expect(res.status).not.toBe(429);
    }

    const res = await liveDatesPost(makeRequest("http://localhost/api/exams/live-dates", {}));
    expect(res.status).toBe(429);
    const json = await res.json();
    expect(json.error.code).toBe("rate_limited");
  });
});
