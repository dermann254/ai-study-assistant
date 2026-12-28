import { beforeEach, describe, expect, it, vi } from "vitest";
const { parserArgs, writeFile, mkdir, screenshot, text, insert } = vi.hoisted(() => ({ parserArgs: vi.fn(), writeFile: vi.fn(), mkdir: vi.fn(), screenshot: vi.fn(), text: vi.fn(), insert: vi.fn() }));
vi.mock("node:fs", () => ({ default: { existsSync: () => false, readdirSync: () => [], statSync: vi.fn() } }));
vi.mock("node:fs/promises", () => ({ default: { readFile: vi.fn(), writeFile, mkdir } }));
vi.mock("pdf-parse", () => ({ PDFParse: class {
 static setWorker() {};
 constructor(args: unknown) { parserArgs(args); }
 getText() { return text(); }
 getScreenshot() { return screenshot(); }
 destroy() { return Promise.resolve(); }
} }));
vi.mock("@/lib/library", () => ({ getSource: () => ({ id: "s13", title: "Test", pageCount: 2, file: "test.pdf", audio: { folder: "missing-folder" } }) }));
vi.mock("@/lib/materials-store", () => ({ getMaterialSource: () => ({ filePath: "https://cdn.example.test/test.pdf" }) }));
vi.mock("@/lib/ocr", () => ({ ocrPageImage: vi.fn() }));
vi.mock("@/lib/audio-manifest", () => ({ default: { s13: { folder: "missing-folder", tracks: [{ index: 0, url: "https://cdn.example.test/test.mp3", playable: true }] } } }));
beforeEach(() => { vi.resetModules(); vi.clearAllMocks(); text.mockResolvedValue({ pages: [{ num: 1, text: "This is a sample reading exercise containing enough clear words to exercise the native text extraction successfully without any OCR request to an external service." }], text: "This is a sample reading exercise containing enough clear words to exercise the native text extraction successfully without any OCR request to an external service.", total: 2 }); });
describe("serverless materials", () => {
 it("uses the catalog CDN when local study materials are absent", async () => {
  const { getPageText } = await import("@/lib/materials");
  expect((await getPageText("s13", 1))?.textSource).toBe("native");
  expect(parserArgs).toHaveBeenCalledWith({ url: "https://cdn.example.test/test.pdf" });
 });
 it("reads only the requested page rather than the combined document text", async () => {
  const pageText = "This second page contains a separate reading exercise with enough clear words for native extraction without requiring any OCR service request.";
  text.mockResolvedValue({ pages: [{ num: 1, text: "First page" }, { num: 2, text: pageText }], text: "Combined document text must not leak into the selected page.", total: 2 });
  const { getPageText } = await import("@/lib/materials");
  const result = await getPageText("s13", 2);
  expect(result?.text).toBe(pageText);
  expect(result?.textSource).toBe("native");
 });
 it("uses the audio manifest when the local folder is absent", async () => {
  const { listAudioTracks } = await import("@/lib/materials");
  expect(listAudioTracks("s13")?.tracks[0].url).toBe("https://cdn.example.test/test.mp3");
 });
 it("returns rendered images even when optional disk caching fails", async () => {
  screenshot.mockResolvedValue({ pages: [{ data: new Uint8Array([1,2,3]) }] });
  mkdir.mockRejectedValue(new Error("read-only"));
  const { renderMaterialPageImage } = await import("@/lib/materials");
  expect((await renderMaterialPageImage("s13", 1))?.buffer).toEqual(Buffer.from([1,2,3]));
  expect(mkdir.mock.calls[0][0]).toContain("say-it-again");
 });
});
