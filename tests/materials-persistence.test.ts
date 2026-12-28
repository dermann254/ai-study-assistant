import { beforeEach, expect, it, vi } from "vitest";
const { insert } = vi.hoisted(() => ({ insert: vi.fn() }));
vi.mock("@/lib/db", () => ({ dbInsert: insert, dbSelect: vi.fn(), isDbConfigured: () => true }));
import { upsertMaterial } from "@/lib/materials-store";
beforeEach(() => { vi.clearAllMocks(); });
it("reports a failed registration instead of silently succeeding", async () => {
 insert.mockRejectedValue(new Error("database unavailable"));
 await expect(upsertMaterial("user-uploads/u/book.pdf", "user", "u", "de")).rejects.toThrow("database unavailable");
});
it("still supports the legacy schema fallback", async () => {
 insert.mockRejectedValueOnce(new Error("column language_code does not exist")).mockResolvedValueOnce({});
 await expect(upsertMaterial("user-uploads/u/book.pdf", "user", "u", "de")).resolves.toBeUndefined();
 expect(insert).toHaveBeenCalledTimes(2);
});
it("propagates legacy fallback failure too", async () => {
 insert.mockRejectedValueOnce(new Error("column language_code does not exist")).mockRejectedValueOnce(new Error("database unavailable"));
 await expect(upsertMaterial("user-uploads/u/book.pdf", "user", "u", "de")).rejects.toThrow("database unavailable");
});
