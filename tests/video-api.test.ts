import { beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("@/lib/nvidia", () => ({ nvidiaJsonCompletion: vi.fn() }));
vi.mock("youtube-search-api", () => ({ GetListByKeyword: vi.fn() }));
import { nvidiaJsonCompletion } from "@/lib/nvidia";
import { GetListByKeyword } from "youtube-search-api";
import { GET as search } from "@/app/api/youtube/search/route";
import { GET as feed } from "@/app/api/videos/feed/route";
import { GET as transcript } from "@/app/api/youtube/transcript/route";
import { POST as worksheet } from "@/app/api/videos/worksheet/route";
import { parseCaptionVtt } from "@/lib/video-captions";
const id = "abcdefghijk";
const request = (body: unknown) => new Request("https://example.test/api/videos/worksheet", { method: "POST", body: JSON.stringify(body) });
const worksheetBody = { videoId: id, transcript: "Hallo! Ich bin Anna. Ich wohne in Berlin und lerne Deutsch.", nativeLanguage: "en", targetLanguage: "de", level: "A1" };
const generated = { summary: "Anna learns German in Berlin.", questions: Array.from({length:5}, (_, index) => index === 0 ? { type: "true-false", question: "Anna lives in Berlin?", correct: true, explanation: "She says so." } : { type: "multiple-choice", question: "Where?", options: ["Berlin", "Bonn"], correct: 0, explanation: "She says Berlin." }), keyExpressions: ["Hallo — Hello", "Ich — I", "bin — am", "wohne — live", "Deutsch — German"] };
beforeEach(() => { vi.resetAllMocks(); vi.unstubAllEnvs(); vi.unstubAllGlobals(); vi.stubEnv("YOUTUBE_API_KEY", ""); vi.stubEnv("YOUTUBE_CAPTIONS_ACCESS_TOKEN", ""); });
describe("video API validation", () => {
 it.each(["limit=-1", "limit=NaN", "limit=0", "page=0", "page=2&limit=50", "language=zz", "level=BAD"])("rejects invalid search %s", async query => {
  const response = await search(new Request("https://example.test?query=lesson&" + query));
  expect(response.status).toBe(400); expect(GetListByKeyword).not.toHaveBeenCalled();
 });
 it("rejects invalid feed and transcript requests", async () => {
  expect((await feed(new Request("https://example.test?lang=zz"))).status).toBe(400);
  expect((await transcript(new Request("https://example.test?videoId=bad"))).status).toBe(400);
 });
 it("returns structured honest unavailable captions without scraping", async () => {
  const network = vi.fn(); vi.stubGlobal("fetch", network);
  const response = await transcript(new Request("https://example.test?videoId=" + id));
  expect(response.status).toBe(503); expect(await response.json()).toMatchObject({ lines: [], timeUnit: "milliseconds", error: { code: "CAPTIONS_UNAVAILABLE" } }); expect(network).not.toHaveBeenCalled();
 });
 it("rejects empty, oversized or invalid worksheet input before AI", async () => {
  for (const body of [{ videoId: id }, { ...worksheetBody, transcript: " " }, { ...worksheetBody, transcript: "x".repeat(40001) }, null, { ...worksheetBody, videoId: "bad" }]) {
   expect((await worksheet(request(body))).status).toBeGreaterThanOrEqual(400);
  }
  expect(nvidiaJsonCompletion).not.toHaveBeenCalled();
 });
 it("rejects malformed JSON", async () => { expect((await worksheet(new Request("https://example.test", { method: "POST", body: "{" }))).status).toBe(400); });
});
describe("transcript-grounded worksheets", () => {
 it("uses provided text, no extra network requests, and valid answer contracts", async () => {
  vi.mocked(nvidiaJsonCompletion).mockResolvedValue(JSON.stringify(generated));
  const network = vi.fn(); vi.stubGlobal("fetch", network);
  const response = await worksheet(request(worksheetBody));
  expect(response.status).toBe(200); const body = await response.json();
  expect(body.questions[0].correct).toBe(true); expect(body.questions[4].id).toBe(5); expect(body.source).toBe("provided-transcript"); expect(network).not.toHaveBeenCalled();
  const call = vi.mocked(nvidiaJsonCompletion).mock.calls[0];
  expect(JSON.parse(call[0][1].content as string).transcript).toBe(worksheetBody.transcript);
  expect(call[2]).toMatchObject({ timeoutMs: 45000 });
 });
 it.each(["not JSON", JSON.stringify({ summary: "Invented" }), JSON.stringify({ ...generated, questions: [{ ...generated.questions[0], correct: 0 }, ...generated.questions.slice(1)] }), JSON.stringify({ ...generated, questions: generated.questions.map(q => ({ ...q, correct: 99 })) })])("does not disguise invalid output as success", async content => {
  vi.mocked(nvidiaJsonCompletion).mockResolvedValue(content);
  expect((await worksheet(request(worksheetBody))).status).toBe(502);
 });
 it("surfaces insufficient transcript", async () => { vi.mocked(nvidiaJsonCompletion).mockResolvedValue('{"error":"INSUFFICIENT_TRANSCRIPT"}'); expect((await worksheet(request(worksheetBody))).status).toBe(422); });
 it("surfaces provider failure without leaking its error", async () => { vi.mocked(nvidiaJsonCompletion).mockRejectedValue(new Error("private provider details")); const response = await worksheet(request(worksheetBody)); expect(response.status).toBe(503); expect(await response.text()).not.toContain("private provider"); });
});
describe("search and captions", () => {
 it("deduplicates real results and drops invalid IDs, short/live videos", async () => {
  vi.mocked(GetListByKeyword).mockResolvedValue({ items: [{ id, title: "Lesson", length: {seconds:100} }, { id, title: "Duplicate" }, { id: "bad", title: "Invalid" }, { id: "12345678901", title: "Live", isLive: true }, { id: "12345678902", title: "Short", length: {seconds:10} }] } as never);
  const response = await search(new Request("https://example.test?query=lesson")); const body = await response.json(); expect(body.videos).toHaveLength(1); expect(body.hasMore).toBe(false);
 });
 it("returns a clear failure rather than fabricated starter videos", async () => {
  vi.mocked(GetListByKeyword).mockRejectedValue(new Error("network")); const response = await feed(new Request("https://example.test?lang=fr")); expect(response.status).toBe(503); expect(await response.json()).toMatchObject({ videos: [], error: { code: "FEED_UNAVAILABLE" } });
 });
 it("prefers official search when configured", async () => {
  vi.stubEnv("YOUTUBE_API_KEY", "test-key"); const network = vi.fn().mockResolvedValue(Response.json({items:[{ id: {videoId:id}, snippet: {title:"Lesson", channelTitle:"Teacher"} }]})); vi.stubGlobal("fetch", network);
  const response = await search(new Request("https://example.test?query=lesson")); expect(response.status).toBe(200); expect(network.mock.calls[0][0].hostname).toBe("www.googleapis.com"); expect(GetListByKeyword).not.toHaveBeenCalled();
 });
 it("parses VTT timing as milliseconds, preserves text and ignores invalid cues", () => {
  expect(parseCaptionVtt("WEBVTT\n\n00:01.500 --> 00:04.000\nHallo &amp; <b>Welt</b>\n\n00:01:02.000 --> 00:01:03.250 align:start\nWeiter\n\n00:05.000 --> 00:04.000\nInvalid")).toEqual([{start:1500,duration:2500,text:"Hallo & Welt"},{start:62000,duration:1250,text:"Weiter"}]);
 });
 it("downloads only the selected authorized caption language", async () => {
  vi.stubEnv("YOUTUBE_CAPTIONS_ACCESS_TOKEN", "test-token");
  const network=vi.fn().mockResolvedValueOnce(Response.json({items:[{id:"authorized-track",snippet:{language:"de",status:"serving"}}]})).mockResolvedValueOnce(new Response("WEBVTT\n\n00:01.500 --> 00:04.000\nHallo"));vi.stubGlobal("fetch",network);
  const response = await transcript(new Request("https://example.test?videoId="+id+"&language=de")); expect(response.status).toBe(200); expect(await response.json()).toMatchObject({timeUnit:"milliseconds",lines:[{start:1500,duration:2500,text:"Hallo"}]}); expect(network).toHaveBeenCalledTimes(2);
 });
});
