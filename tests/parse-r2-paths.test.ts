import { describe, expect, it } from "vitest";
import { parseBookPath, parseAudioPath } from "@/lib/parse-r2-paths";

describe("parseBookPath", () => {
  it("returns null for non-PDF keys", () => {
    expect(parseBookPath("audio/de/track.mp3")).toBeNull();
    expect(parseBookPath("")).toBeNull();
    expect(parseBookPath("pdfs/de/readme.txt")).toBeNull();
  });

  it("detects language from folder path", () => {
    const result = parseBookPath("pdfs/de/treffpunkt-1.pdf");
    expect(result).not.toBeNull();
    expect(result!.languageCode).toBe("de");
  });

  it("detects language from folder for all supported languages", () => {
    const cases: [string, string][] = [
      ["pdfs/fr/alter-ego.pdf", "fr"],
      ["pdfs/es/aula.pdf", "es"],
      ["pdfs/it/corso.pdf", "it"],
      ["pdfs/pt/portugues.pdf", "pt"],
      ["pdfs/ja/genki.pdf", "ja"],
      ["pdfs/ar/arabic.pdf", "ar"],
    ];
    for (const [key, lang] of cases) {
      const r = parseBookPath(key);
      expect(r).not.toBeNull();
      expect(r!.languageCode).toBe(lang);
    }
  });

  it("detects language from filename when folder has no code", () => {
    const r = parseBookPath("user-uploads/lehrwerk-a1.pdf");
    expect(r).not.toBeNull();
    expect(r!.languageCode).toBe("de");
  });

  it("detects French from filename prefix", () => {
    const r = parseBookPath("discover-cache/edito-b1.pdf");
    expect(r).not.toBeNull();
    expect(r!.languageCode).toBe("fr");
  });

  it("detects Japanese from filename prefix", () => {
    const r = parseBookPath("discover-cache/genki-n5.pdf");
    expect(r).not.toBeNull();
    expect(r!.languageCode).toBe("ja");
  });

  it("detects Arabic from filename prefix", () => {
    const r = parseBookPath("discover-cache/arabic-beginner.pdf");
    expect(r).not.toBeNull();
    expect(r!.languageCode).toBe("ar");
  });

  it("returns empty languageCode when no language detected", () => {
    const r = parseBookPath("pdfs/unknown/some-book.pdf");
    expect(r).not.toBeNull();
    expect(r!.languageCode).toBe("");
  });

  it("infers level from folder path", () => {
    const r = parseBookPath("pdfs/de/a1/treffpunkt.pdf");
    expect(r).not.toBeNull();
    expect(r!.level).toBe("A1");
  });

  it("infers level from filename", () => {
    const r = parseBookPath("pdfs/de/treffpunkt-b2.pdf");
    expect(r).not.toBeNull();
    expect(r!.level).toBe("B2");
  });

  it("infers Japanese level N5 from filename", () => {
    const r = parseBookPath("pdfs/ja/genki-n5.pdf");
    expect(r).not.toBeNull();
    expect(r!.level).toBe("N5");
  });

  it("defaults to A1 when no level found", () => {
    const r = parseBookPath("pdfs/de/treffpunkt.pdf");
    expect(r).not.toBeNull();
    expect(r!.level).toBe("A1");
  });

  it("cleans title from filename", () => {
    const r = parseBookPath("pdfs/de/my-course-book.pdf");
    expect(r).not.toBeNull();
    expect(r!.title).toBe("My course book");
  });

  it("strips UUID prefix from title", () => {
    const r = parseBookPath("pdfs/de/12345678-1234-1234-1234-123456789abc_treffpunkt.pdf");
    expect(r).not.toBeNull();
    expect(r!.title).toBe("Treffpunkt");
  });

  it("returns folder and fileName", () => {
    const r = parseBookPath("pdfs/de/treffpunkt-1.pdf");
    expect(r).not.toBeNull();
    expect(r!.folder).toBe("pdfs/de");
    expect(r!.fileName).toBe("treffpunkt-1.pdf");
  });
});

describe("parseAudioPath", () => {
  it("returns null for non-audio paths", () => {
    expect(parseAudioPath("pdfs/de/book.pdf")).toBeNull();
    expect(parseAudioPath("")).toBeNull();
    expect(parseAudioPath("audio/")).toBeNull();
  });

  it("extracts slug from audio path", () => {
    const r = parseAudioPath("audio/Lagune 1 Kursbuch Audios/track01.mp3");
    expect(r).not.toBeNull();
    expect(r!.slug).toBe("Lagune 1 Kursbuch Audios");
  });

  it("strips Audios suffix from bookName", () => {
    const r = parseAudioPath("audio/Lagune 1 Kursbuch Audios/track01.mp3");
    expect(r).not.toBeNull();
    expect(r!.bookName).toBe("Lagune 1 Kursbuch");
  });

  it("detects German from slug keywords", () => {
    const cases: [string, string][] = [
      ["audio/Lagune 1 Kursbuch Audios/track.mp3", "de"],
      ["audio/Arbeitsbuch 2 Audios/track.mp3", "de"],
      ["audio/Kursbuch 3 Audios/track.mp3", "de"],
    ];
    for (const [key, lang] of cases) {
      const r = parseAudioPath(key);
      expect(r).not.toBeNull();
      expect(r!.languageCode).toBe(lang);
    }
  });

  it("detects French from slug keywords", () => {
    const r = parseAudioPath("audio/Alter Ego 2 Francais Audios/track.mp3");
    expect(r).not.toBeNull();
    expect(r!.languageCode).toBe("fr");
  });

  it("detects Spanish from slug keywords", () => {
    const r = parseAudioPath("audio/Aula 1 Espanol Audios/track.mp3");
    expect(r).not.toBeNull();
    expect(r!.languageCode).toBe("es");
  });

  it("detects Italian from slug keywords", () => {
    const r = parseAudioPath("audio/Italiano 1 Audios/track.mp3");
    expect(r).not.toBeNull();
    expect(r!.languageCode).toBe("it");
  });

  it("detects Portuguese from slug keywords", () => {
    const r = parseAudioPath("audio/Portugues 1 Audios/track.mp3");
    expect(r).not.toBeNull();
    expect(r!.languageCode).toBe("pt");
  });

  it("detects Japanese from slug keywords", () => {
    const r = parseAudioPath("audio/Nihongo 1 Audios/track.mp3");
    expect(r).not.toBeNull();
    expect(r!.languageCode).toBe("ja");
  });

  it("detects Arabic from slug keywords", () => {
    const r = parseAudioPath("audio/Arabic 1 Audios/track.mp3");
    expect(r).not.toBeNull();
    expect(r!.languageCode).toBe("ar");
  });

  it("returns empty languageCode when no language detected", () => {
    const r = parseAudioPath("audio/Unknown Folder/track.mp3");
    expect(r).not.toBeNull();
    expect(r!.languageCode).toBe("");
  });

  it("handles Audios suffix (singular)", () => {
    const r = parseAudioPath("audio/Some Book Audio/track.mp3");
    expect(r).not.toBeNull();
    expect(r!.bookName).toBe("Some Book");
  });

  it("handles no Audios suffix", () => {
    const r = parseAudioPath("audio/Some Book/track.mp3");
    expect(r).not.toBeNull();
    expect(r!.bookName).toBe("Some Book");
  });
});