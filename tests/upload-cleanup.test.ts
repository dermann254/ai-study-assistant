import { beforeEach, describe, expect, it, vi } from "vitest";
const { send, select } = vi.hoisted(() => ({ send: vi.fn(), select: vi.fn() }));
vi.mock("@/lib/s3", () => ({ BUCKET: "test", s3: { send } }));
vi.mock("@/lib/db", () => ({ dbSelect: select }));
import { cleanupAllStaleUploadChunks, cleanupOrphanedFinalUploads } from "@/lib/upload-cleanup";
const old = new Date(0);
function listing(keys: string[]) { return { Contents: keys.map(Key => ({ Key, LastModified: old })) }; }
function deletedKeys() { return send.mock.calls.filter(([c]) => c.constructor.name === "DeleteObjectsCommand").flatMap(([c]) => c.input.Delete.Objects.map((o: { Key: string }) => o.Key)); }
beforeEach(() => { vi.clearAllMocks(); select.mockResolvedValue([]); });
describe("safe upload cleanup", () => {
 it("removes stale chunks and orphans, but preserves registered keys with friendly names", async () => {
  select.mockResolvedValue([{ user_id: "u", key: "user-uploads/u/id-book.pdf", file_name: "book.pdf" }]);
  send.mockResolvedValueOnce(listing(["user-uploads/u/_tmp/id/0", "user-uploads/u/id-book.pdf", "user-uploads/u/orphan.pdf"])).mockResolvedValue({});
  expect(await cleanupAllStaleUploadChunks()).toEqual({ deleted: 2, scanned: 3 });
  expect(deletedKeys()).toEqual(["user-uploads/u/_tmp/id/0", "user-uploads/u/orphan.pdf"]);
 });
 it("never removes final books when the registry read fails", async () => {
  select.mockRejectedValue(new Error("database down"));
  send.mockResolvedValueOnce(listing(["user-uploads/u/_tmp/id/0", "user-uploads/u/book.pdf"])).mockResolvedValue({});
  await cleanupAllStaleUploadChunks();
  expect(deletedKeys()).toEqual(["user-uploads/u/_tmp/id/0"]);
 });
 it("lists the final-upload prefix for one user and skips chunks", async () => {
  select.mockResolvedValue([{ key: "user-uploads/u/id-book.pdf", file_name: "book.pdf" }]);
  send.mockResolvedValueOnce(listing(["user-uploads/u/_tmp/id/0", "user-uploads/u/id-book.pdf", "user-uploads/u/orphan.pdf"])).mockResolvedValue({});
  expect(await cleanupOrphanedFinalUploads("u")).toBe(1);
  expect(send.mock.calls[0][0].input.Prefix).toBe("user-uploads/u/");
  expect(deletedKeys()).toEqual(["user-uploads/u/orphan.pdf"]);
 });
 it("does not even list final uploads after a database failure", async () => {
  select.mockRejectedValue(new Error("database down"));
  expect(await cleanupOrphanedFinalUploads("u")).toBe(0);
  expect(send).not.toHaveBeenCalled();
 });
});
