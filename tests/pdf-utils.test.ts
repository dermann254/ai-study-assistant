import { describe, expect, it } from "vitest";
import { findPdfFileInDir, needsOcrFallback, normalizePdfName } from "@/lib/pdf-utils";

describe("normalizePdfName", () => {
  it("folds case, umlauts and punctuation", () => {
    expect(normalizePdfName("Lagune 1 Kursbuch")).toBe("lagune1kursbuch");
    expect(normalizePdfName("Deutsch-Übungen  Teil 1.pdf")).toBe("deutschubungenteil1pdf");
  });
});

describe("needsOcrFallback", () => {
  it("returns false when there is enough text", () => {
    expect(needsOcrFallback(5, 2000, 1)).toBe(false);
  });

  it("returns true when total text is small", () => {
    expect(needsOcrFallback(5, 100, 0)).toBe(true);
  });

  it("returns true when most pages are empty", () => {
    expect(needsOcrFallback(4, 1000, 3)).toBe(true);
  });

  it("returns false for zero pages", () => {
    expect(needsOcrFallback(0, 0, 0)).toBe(false);
  });

  it("boundary: exactly 500 text with no empty pages is not OCR", () => {
    expect(needsOcrFallback(3, 500, 0)).toBe(false);
  });
});

describe("findPdfFileInDir (OCR route matching)", () => {
  const entries = [
    "Lagune 1 Kursbuch.pdf",
    "A2-B1_Deutsch-Übungen  Teil 1.pdf",
    "notes.txt",
  ];

  it("finds exact normalized match", () => {
    expect(findPdfFileInDir(entries, "Lagune 1 Kursbuch")).toBe("Lagune 1 Kursbuch.pdf");
  });

  it("finds contains match", () => {
    expect(findPdfFileInDir(entries, "Deutsch Ubungen Teil 1")).toBe("A2-B1_Deutsch-Übungen  Teil 1.pdf");
  });

  it("returns null for no match", () => {
    expect(findPdfFileInDir(entries, "Totally Unrelated Book")).toBeNull();
  });

  it("ignores non-pdf files", () => {
    expect(findPdfFileInDir(entries, "notes")).toBeNull();
  });
});
