import { beforeEach, describe, expect, it, vi } from "vitest";
const ai = vi.hoisted(() => ({ configured: true, reply: "{}", chat: vi.fn() }));
vi.mock("@/lib/ai", () => ({ isAiConfigured: () => ai.configured }));
vi.mock("@/lib/nvidia", () => ({ chatCompletion: ai.chat, extractJsonFromReply: (s: string) => s }));
vi.mock("@/lib/rate-limit", () => ({ checkRateLimit: async () => ({ allowed: true }) }));
import { POST as check } from "@/app/api/tools/cv-check/route";
import { POST as polish } from "@/app/api/tools/cv-polish/route";
import { POST as translate } from "@/app/api/tools/cv-translate/route";
import { POST as dictionary } from "@/app/api/dictionary/lookup/route";
import { dictionaryEntrySchema } from "@/lib/dictionary-validation";
import { getSalaryCountries } from "@/lib/salary-calculators/countries";
const request = (data: unknown) => new Request("http://localhost/api/test", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) });

beforeEach(() => { ai.configured = true; ai.chat.mockReset(); });
describe.each([["check", check], ["polish", polish], ["translate", translate]] as const)("CV %s validation", (_, handler) => {
  it.each([null, [], "text", 12])("rejects non-object %j before AI", async data => {
    expect((await handler(request(data))).status).toBe(400);
    expect(ai.chat).not.toHaveBeenCalled();
  });
  it("rejects malformed JSON", async () => {
    const res = await handler(new Request("http://localhost/api/test", { method: "POST", body: "{" }));
    expect(res.status).toBe(400);
  });
});
it.each([{}, {cvData: null}, {cvData: []}, {cvData: {summary: " "}}, {cvData: {summary: "Developer"}, countryCode: 5}])("rejects empty/invalid translation %j", async data => {
  expect((await translate(request(data))).status).toBe(400);
  expect(ai.chat).not.toHaveBeenCalled();
});
it("preserves valid CV AI responses", async () => {
  ai.chat.mockResolvedValueOnce('{"feedback":"- Add clear dates"}');
  expect((await (await check(request({cvText: "Sample developer CV"}))).json()).feedback).toContain("dates");
});
describe("dictionary validation", () => {
  it.each([null, [], {}, {query: 42, targetLanguage: "de"}, {query: " ", targetLanguage: "de"}, {query: "x".repeat(201), targetLanguage: "de"}, {query: "Haus", targetLanguage: []}])("rejects invalid request %j", async data => {
    expect((await dictionary(request(data))).status).toBe(400);
    expect(ai.chat).not.toHaveBeenCalled();
  });
  it("validates before checking service configuration", async () => {
    ai.configured = false;
    expect((await dictionary(request(null))).status).toBe(400);
    expect((await dictionary(request({ query: "Haus", targetLanguage: "de" }))).status).toBe(503);
  });
  it("rejects AI data that would crash entry rendering", async () => {
    ai.chat.mockResolvedValue('{"headword":"Haus","definitions":"house"}');
    expect((await dictionary(request({ query: "Haus", targetLanguage: "de" }))).status).toBe(502);
  });
  it("accepts a complete entry", async () => {
    const entry = { headword: "Haus", partOfSpeech: "noun", cefrLevel: "A1", grammarBadge: "das", definitions: ["house"], collocations: ["zu Hause"], examples: [{target: "Das Haus ist klein.", translation: "The house is small."}] };
    expect(dictionaryEntrySchema.safeParse(entry).success).toBe(true);
    ai.chat.mockResolvedValue(JSON.stringify(entry));
    const res = await dictionary(request({ query: "Haus", targetLanguage: "de" }));
    expect(res.status).toBe(200);
    expect((await res.json()).entry).toEqual(entry);
  });
});
it("uses only implemented salary country calculators, not language codes", () => {
  expect(getSalaryCountries(["de", "at", "ch", "jp", "ae", "ar", "ca", "br"]).map(c => c.code)).toEqual(["de", "jp", "ae"]);
});
