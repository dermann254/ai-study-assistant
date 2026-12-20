import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { visionOcrPage, type OcrPageResult } from "@/lib/nvidia";

const VISION_DOWN_MS = 3 * 60 * 1000;
let visionDownUntil = 0;

const LANGUAGE_TO_TESSERACT: Record<string, string> = {
  english: "eng",
  german: "deu",
  french: "fra",
  spanish: "spa",
  italian: "ita",
  portuguese: "por",
  dutch: "nld",
  russian: "rus",
  polish: "pol",
  turkish: "tur",
  arabic: "ara",
  chinese: "chi_sim",
  mandarin: "chi_sim",
  japanese: "jpn",
  korean: "kor",
  swedish: "swe",
  norwegian: "nor",
  danish: "dan",
  finnish: "fin",
  czech: "ces",
  greek: "ell",
  hebrew: "heb",
  hindi: "hin",
  indonesian: "ind",
  romanian: "ron",
  slovak: "slk",
  ukrainian: "ukr",
  hungarian: "hun",
  bulgarian: "bul",
  croatian: "hrv",
  serbian: "srp",
  thai: "tha",
  vietnamese: "vie",
  swahili: "swa",
  malay: "msa",
  malaysian: "msa",
  catalan: "cat",
  welsh: "cym",
  icelandic: "isl",
  lithuanian: "lit",
  latvian: "lav",
  estonian: "est",
  slovenian: "slv",
  macedonian: "mkd",
  albanian: "sqi",
  basque: "eus",
  galician: "glg",
  tagalog: "tgl",
  afrikaans: "afr",
  amharic: "amh",
  azerbaijani: "aze",
  bengali: "ben",
  burmese: "mya",
  georgian: "kat",
  gujarati: "guj",
  kannada: "kan",
  khmer: "khm",
  lao: "lao",
  malayalam: "mal",
  marathi: "mar",
  nepali: "nep",
  persian: "fas",
  punjabi: "pan",
  sinhala: "sin",
  tamil: "tam",
  telugu: "tel",
  urdu: "urd",
  yiddish: "yid",
};

/** Map a language name to one or more Tesseract language codes. */
export function tesseractLanguagesFor(languageName?: string | null): string[] {
  const wanted = (languageName || "").trim().toLowerCase();
  const code = LANGUAGE_TO_TESSERACT[wanted] || "eng";
  return code === "eng" ? ["eng"] : [code, "eng"];
}

/**
 * OCR a page image. Tries NVIDIA vision first; if it is down or fails, falls
 * back to local Tesseract OCR so scanned pages can still be read.
 */
export async function ocrPageImage(imageDataUrl: string, languageName?: string | null): Promise<OcrPageResult> {
  if (Date.now() > visionDownUntil) {
    try {
      return await visionOcrPage(imageDataUrl, "B1", languageName || "German");
    } catch (error) {
      const message = error instanceof Error ? error.message : "";
      if (/status 5|unavailable|reach|timed out|too long/i.test(message)) {
        visionDownUntil = Date.now() + VISION_DOWN_MS;
      }
      // fall through to Tesseract
    }
  }

  const langs = tesseractLanguagesFor(languageName);
  const cachePath = path.join(os.tmpdir(), "tessdata");
  try {
    fs.mkdirSync(cachePath, { recursive: true });
  } catch {
    // ignore
  }
  let worker: { terminate: () => Promise<unknown> } | null = null;
  try {
    const { createWorker } = await import("tesseract.js");
    worker = await createWorker(langs, 1, { cachePath, logger: () => {} });
    const { data } = await (worker as unknown as { recognize: (url: string) => Promise<{ data: { text: string } }> }).recognize(imageDataUrl);
    return {
      text: data.text || "",
      topics: [],
      scene: "",
      vocabulary: [],
    };
  } finally {
    if (worker) await worker.terminate().catch(() => {});
  }
}
