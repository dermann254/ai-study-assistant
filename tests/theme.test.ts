import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { getTargetLanguageConfig } from "@/lib/languages";
import { contrastRatio, languageThemeTokens } from "@/lib/theme";
const languages = ["de", "fr", "es", "it", "pt", "ar", "ja"];
describe("target language theme contrast", () => {
  it.each(languages)("keeps filled buttons and text accents readable for %s", code => {
    const theme = getTargetLanguageConfig(code).theme;
    const tokens = languageThemeTokens(theme);
    expect(tokens["--brand-primary"]).toBe(theme.primary);
    expect(contrastRatio(theme.primary, tokens["--brand-primary-text"])).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(theme.secondary, tokens["--brand-secondary-text"])).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(theme.accentSoft, tokens["--brand-soft-text"])).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(tokens["--accent-text"], "#111827")).toBeGreaterThanOrEqual(4.5);
  });
  it("changes the active palette when target language changes", () => {
    expect(languageThemeTokens(getTargetLanguageConfig("de").theme)).not.toEqual(languageThemeTokens(getTargetLanguageConfig("fr").theme));
  });
  it("aliases accent fills to the active brand instead of a fixed yellow", () => {
    const css = readFileSync("app/globals.css", "utf8");
    expect(css).toContain("--accent: var(--brand-primary)");
    expect(css).toMatch(/\.btn-primary\s*\{[^}]*color: var\(--brand-primary-text\)/);
  });
  it("does not blur the full-screen photograph or preload failed images", () => {
    const source = readFileSync("components/HistoricBackground.tsx", "utf8");
    expect(source).toContain('className="historic-scrim"');
    expect(source).not.toContain("backdrop-blur");
    expect(source).not.toContain("if (!chosen) chosen =");
    expect(source).toContain("setPhoto(null)");
    expect(readFileSync("components/LanguageProviderWrapper.tsx", "utf8")).toContain('className="app-shell"');
  });
});
