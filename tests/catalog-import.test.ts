import { afterEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ send: vi.fn(), service: vi.fn() }));
vi.mock("@/lib/s3", () => ({ s3: { send: mocks.send }, BUCKET: "test" }));
vi.mock("@/lib/supabase", () => ({ getSupabaseServiceRole: mocks.service }));
import { POST } from "@/app/api/books/sync-r2/route";
afterEach(() => { vi.unstubAllEnvs(); vi.clearAllMocks(); });
describe("global catalog import authorization", () => {
  it("rejects anonymous calls before accessing privileged services", async () => {
    vi.stubEnv("CRON_SECRET", "test-only-admin-secret");
    const response = await POST(new Request("http://localhost/api/books/sync-r2", { method: "POST" }));
    expect(response.status).toBe(403);
    expect(mocks.service).not.toHaveBeenCalled();
    expect(mocks.send).not.toHaveBeenCalled();
  });
  it("fails closed when the administrator secret is not configured", async () => {
    vi.stubEnv("CRON_SECRET", "");
    const response = await POST(new Request("http://localhost/api/books/sync-r2", { method: "POST", headers: { authorization: "Bearer undefined" } }));
    expect(response.status).toBe(403);
    expect(mocks.service).not.toHaveBeenCalled();
  });
});
