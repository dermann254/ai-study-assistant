import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
const root = process.cwd();
function source(file: string) { return fs.readFileSync(path.join(root, file), "utf8"); }
const excluded = new Set(["HistoricBackground.tsx", "LanguageProviderWrapper.tsx"]);
const files = ["app", "components"].flatMap(dir => fs.readdirSync(path.join(root, dir), {recursive: true})
  .filter((file): file is string => typeof file === "string" && file.endsWith(".tsx") && !excluded.has(path.basename(file)))
  .map(file => path.join(dir, file)));
describe("semantic brand foregrounds", () => {
  it("uses contrast-adjusted inline accents, never the background brand token", () => {
    for (const file of files) expect(source(file), file).not.toMatch(/text-\[var\(--(?:accent|brand-primary)\)\]/);
  });
  it("never uses the inline accent-text token for a background", () => {
    for (const file of files) expect(source(file), file).not.toContain("bg-[var(--accent-text)]");
  });
  it("pairs filled accent controls with their own foreground instead of surface text", () => {
    for (const file of ["components/SiteHeader.tsx", "components/StartForm.tsx", "components/ListenClient.tsx", "components/VoiceToggle.tsx", "components/SprechenTabs.tsx", "components/SpeakingExamRoom.tsx"]) {
      expect(source(file), file).not.toMatch(/bg-\[var\(--accent\)\](?!\/)[^"'\x60\r\n]*?text-\[var\(--text-primary\)\]/);
      expect(source(file), file).toContain("text-[var(--brand-primary-text)]");
    }
  });
  it("keeps the quick request panel caption and the home echo readable on accent", () => {
    expect(source("components/StartForm.tsx")).toContain('text-[var(--brand-primary-text)]">Ask for anything');
    expect(source("app/page.tsx")).toContain('text-[var(--brand-primary-text)]">Say it again.</span>');
  });
  it("removes fixed gold from video actions while preserving natural PDF rendering", () => {
    expect(source("app/videos/page.tsx")).not.toMatch(/#D4AF37/i);
    expect(source("components/PdfCanvasViewer.tsx")).toContain('ctx.fillStyle = "#ffffff"');
    expect(source("components/SessionClient.tsx")).toContain('bg-[#DC2626] text-white');
  });
});

it("pairs explicit soft brand fills with the computed soft foreground", () => {
  for (const file of ["app/book-exam/page.tsx", "app/cheat-sheets/page.tsx", "app/dictionary/page.tsx", "components/ListenClient.tsx", "components/SpeakingExamRoom.tsx", "components/SiteHeader.tsx", "app/tools/grade-converter/page.tsx"]) {
    const lines = source(file).split("\n").filter(line => line.includes("bg-[var(--brand-accent-soft)]"));
    expect(lines.length, file).toBeGreaterThan(0);
    for (const line of lines) expect(line, file).toContain("text-[var(--brand-soft-text)]");
  }
});
