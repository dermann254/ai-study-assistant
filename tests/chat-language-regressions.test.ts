import { beforeEach, expect, it, vi } from "vitest";
const { complete } = vi.hoisted(() => ({ complete: vi.fn() }));
vi.mock("@/lib/db", () => ({ dbSelectOne: vi.fn() }));
vi.mock("@/lib/nvidia", () => ({ nvidiaJsonCompletion: complete }));
import { POST } from "@/app/api/chat/route";
const germanReply = { spoken_reply: "Der Bahnhof ist in der Stadt und die Frau wartet.", corrections: [] };
beforeEach(() => { vi.clearAllMocks(); });
function request(target_language: string) {
  return new Request("http://localhost/api/chat", { method: "POST", headers: {"Content-Type": "application/json"}, body: JSON.stringify({ message: "Hallo", profile: {target_language, native_language: "English"} }) });
}
it.each(["de", "German", " german ", "Deutsch", "DE", "de-DE", "de_AT"])("does not reject German output for target %s", async (target) => {
  complete.mockResolvedValue(JSON.stringify(germanReply));
  const response = await POST(request(target));
  expect(response.status).toBe(200);
  expect((await response.json()).spoken_reply).toBe(germanReply.spoken_reply);
  expect(complete).toHaveBeenCalledTimes(1);
});
it.each(["French", "fr", "Danish"])("retains German-leak retry for non-German target %s", async (target) => {
  complete.mockResolvedValueOnce(JSON.stringify(germanReply)).mockResolvedValueOnce(JSON.stringify({spoken_reply: "Bonjour !", corrections: []}));
  const response = await POST(request(target));
  expect(response.status).toBe(200);
  expect((await response.json()).spoken_reply).toBe("Bonjour !");
  expect(complete).toHaveBeenCalledTimes(2);
});
