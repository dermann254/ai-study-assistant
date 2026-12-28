// Helper to construct direct Cloudflare R2 public URLs
// R2 bucket: ai-assistant (Public Access: Enabled)
// Base URL from env: NEXT_PUBLIC_R2_PUBLIC_URL
// Falls back to constructing from known bucket config

const R2_PUBLIC_BASE = (process.env.NEXT_PUBLIC_R2_PUBLIC_URL || 'https://pub-9c350160de894689ab571504e596860d.r2.dev').replace(/\/$/, '');

/**
 * Normalize any R2 URL or key to the public CDN URL.
 *
 * Examples:
 *   getR2PublicUrl("pdfs/de/treffpunkt-1.pdf")
 *     -> "https://pub-9c350160de894689ab571504e596860d.r2.dev/pdfs/de/treffpunkt-1.pdf"
 *   getR2PublicUrl("https://pub-9c350160de894689ab571504e596860d.r2.dev/pdfs/de/treffpunkt-1.pdf?X-Amz-Signature=abc")
 *     -> "https://pub-9c350160de894689ab571504e596860d.r2.dev/pdfs/de/treffpunkt-1.pdf"
 *   getR2PublicUrl("https://464ae0a3d6be942858c72bc14029a700.r2.cloudflarestorage.com/ai-assistant/pdfs/de/treffpunkt-1.pdf")
 *     -> "https://pub-9c350160de894689ab571504e596860d.r2.dev/pdfs/de/treffpunkt-1.pdf"
 *   getR2PublicUrl("/pdfs/de/treffpunkt-1.pdf")
 *     -> "https://pub-9c350160de894689ab571504e596860d.r2.dev/pdfs/de/treffpunkt-1.pdf"
 */
export function getR2PublicUrl(keyOrUrl: string): string {
  if (!keyOrUrl) return "";

  // Extract the key from the input (strip query params, fragments, and protocol/host)
  let key = keyOrUrl;

  // Strip query params and fragments first
  key = key.split("?")[0].split("#")[0];

  // If it's a URL, extract just the path portion
  const urlMatch = key.match(/^https?:\/\/[^/]+\/(.+)$/i);
  if (urlMatch) {
    key = urlMatch[1];
  }

  // Strip leading slash
  key = key.startsWith("/") ? key.slice(1) : key;

  // Strip bucket name prefix if present (e.g., ai-assistant/)
  const parts = key.split("/");
  if (parts[0] === "ai-assistant") {
    key = parts.slice(1).join("/");
  }

  // If key is empty, return base
  if (!key) return R2_PUBLIC_BASE;

  return `${R2_PUBLIC_BASE}/${key}`;
}

/** Shortcut for PDFs: pdfs/<language>/<file> */
export function pdfUrl(languageCode: string, fileName: string): string {
  return getR2PublicUrl(`pdfs/${languageCode.toLowerCase()}/${fileName}`);
}

/** Shortcut for audio: audio/<same-book-slug>/<track> */
export function audioUrl(languageCode: string, slug: string, trackName: string): string {
  return getR2PublicUrl(`audio/${languageCode.toLowerCase()}/${slug}/${trackName}`);
}

export default getR2PublicUrl;