import { describe, expect, it } from "vitest";
import {
  DEFAULT_SETTINGS,
  LANGUAGES,
  MAGPIE_LOCALES,
  getLanguage,
  magpieLocaleFor,
  resolveLanguage,
} from "@/lib/languages";

describe("language presets", () => {
  it("has 37 unique languages with German first", () => {
    expect(LANGUAGES).toHaveLength(37);
    expect(new Set(LANGUAGES.map((language) => language.code)).size).toBe(37);
    expect(LANGUAGES[0].code).toBe("de");
    expect(DEFAULT_SETTINGS.languageCode).toBe("de");
  });

  it("gives German, Spanish, Arabic and Dutch the right locales", () => {
    expect(getLanguage("de")).toMatchObject({ locale: "de-DE", magpieLocale: "de-DE" });
    expect(getLanguage("es")).toMatchObject({ locale: "es-ES", magpieLocale: "es-US" });
    expect(getLanguage("ar")).toMatchObject({ locale: "ar-SA", magpieLocale: "ar-XA" });
    expect(getLanguage("nl")).toMatchObject({ locale: "nl-NL", magpieLocale: null });
  });

  it("uses only the 12 Magpie locales the model supports", () => {
    const used = LANGUAGES.map((language) => language.magpieLocale).filter((locale): locale is string => locale !== null);
    expect(used).toHaveLength(12);
    expect(new Set(used)).toEqual(new Set(MAGPIE_LOCALES));
  });
});

describe("resolveLanguage", () => {
  it("resolves a preset code", () => {
    expect(resolveLanguage({ languageCode: "fr", customLanguage: "", customLocale: "" })).toEqual({
      code: "fr",
      name: "French",
      locale: "fr-FR",
    });
  });

  it("keeps a valid locale for the Other language and drops a bad one", () => {
    expect(resolveLanguage({ languageCode: "other", customLanguage: "Klingon", customLocale: "tlh" })).toEqual({
      code: "other",
      name: "Klingon",
      locale: "tlh",
    });
    expect(resolveLanguage({ languageCode: "other", customLanguage: "Klingon", customLocale: "not a locale!" })).toEqual({
      code: "other",
      name: "Klingon",
      locale: null,
    });
  });

  it("falls back to German for an unknown saved code", () => {
    expect(resolveLanguage({ languageCode: "xx", customLanguage: "", customLocale: "" }).name).toBe("German");
  });
});

describe("magpieLocaleFor", () => {
  it("returns the mapped locale for presets and null for custom languages", () => {
    expect(magpieLocaleFor({ code: "de", name: "German", locale: "de-DE" })).toBe("de-DE");
    expect(magpieLocaleFor({ code: "es", name: "Spanish", locale: "es-ES" })).toBe("es-US");
    expect(magpieLocaleFor({ code: "nl", name: "Dutch", locale: "nl-NL" })).toBeNull();
    expect(magpieLocaleFor({ code: "other", name: "German", locale: "de-DE" })).toBeNull();
  });
});
