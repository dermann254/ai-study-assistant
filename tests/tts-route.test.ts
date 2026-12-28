import { afterEach, describe, expect, it, vi } from "vitest";
vi.mock("@/lib/rate-limit", () => ({ checkRateLimit: vi.fn(async () => ({ allowed: true })) }));
vi.mock("msedge-tts", () => ({
  OUTPUT_FORMAT: { AUDIO_24KHZ_48KBITRATE_MONO_MP3: "mp3" },
  MsEdgeTTS: class {
    async setMetadata() {}
    toStream() { return { audioStream: (async function* () { yield Buffer.from("test-audio"); })() }; }
  },
}));
import { POST } from "@/app/api/tts/route";
afterEach(() => { vi.restoreAllMocks(); vi.useRealTimers(); });
function request(body: unknown) { return new Request("http://localhost/api/tts", { method: "POST", headers: { "Content-Type": "application/json", Origin: "http://localhost" }, body: JSON.stringify(body) }); }
describe("dialogue speech endpoint", () => {
  it("synthesizes dialogue without requiring a redundant text field", async () => {
    vi.useFakeTimers();
    const response = await POST(request({ language: "de", dialogue: [{ speaker: "Host", role: "host", text: "Hallo!" }] }));
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("audio/mpeg");
    expect((await response.arrayBuffer()).byteLength).toBeGreaterThan(0);
  });
  it("accepts the mock exam's empty text with dialogue", async () => {
    vi.useFakeTimers();
    const response = await POST(request({ text: "", language: "de", dialogue: [{ speaker: "Host", text: "Hallo!" }] }));
    expect(response.headers.get("content-type")).toBe("audio/mpeg");
  });
  it("keeps the browser fallback for a request with neither text nor dialogue", async () => {
    const response = await POST(request({ language: "de" }));
    expect(await response.json()).toEqual({ useBrowserFallback: true });
  });
});
