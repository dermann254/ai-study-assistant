import { NextResponse } from "next/server";
import { OPEN_COURSEBOOKS } from "@/src/config/openCoursebooks";
import { s3, BUCKET } from "@/lib/s3";
import {
  GetObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
} from "@aws-sdk/client-s3";

export const runtime = "nodejs";
export const maxDuration = 60;

const R2_CACHE_PREFIX = "discover-cache/";
const TIMEOUT_MS = 4000;
const MAX_REDIRECTS = 5;

function isPdfContent(contentType: string | null, firstBytes: Uint8Array): boolean {
  const ct = (contentType ?? "").toLowerCase();
  const isPdfType = ct.includes("pdf") || ct.includes("octet-stream");
  const startsWithPdf =
    firstBytes.length >= 4 &&
    firstBytes[0] === 0x25 &&
    firstBytes[1] === 0x50 &&
    firstBytes[2] === 0x44 &&
    firstBytes[3] === 0x46;
  return isPdfType && startsWithPdf;
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout>;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error("request timed out")), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

async function readBodyWithTimeout(
  reader: ReadableStreamDefaultReader<Uint8Array>,
  ms: number,
): Promise<{ chunks: Uint8Array[]; ok: boolean }> {
  const chunks: Uint8Array[] = [];
  try {
    while (true) {
      const result = await withTimeout(reader.read(), ms);
      if (result.done) return { chunks, ok: true };
      if (result.value) chunks.push(result.value);
    }
  } catch {
    return { chunks, ok: false };
  }
}

/** Fetch with manual redirect handling: each hop gets its own timeout,
 * so a slow redirect target fails fast instead of stalling one long fetch. */
async function fetchWithManualRedirect(
  url: string,
  ms: number,
  headers: HeadersInit,
): Promise<Response> {
  let currentUrl = url;
  for (let hops = 0; hops < MAX_REDIRECTS; hops++) {
    const response = await withTimeout(
      fetch(currentUrl, { redirect: "manual", headers }),
      ms,
    );
    if (
      response.status === 301 ||
      response.status === 302 ||
      response.status === 303 ||
      response.status === 307 ||
      response.status === 308
    ) {
      const location = response.headers.get("location");
      if (!location) {
        response.body?.cancel();
        throw new Error("Redirect without location");
      }
      response.body?.cancel();
      currentUrl = new URL(location, currentUrl).href;
      continue;
    }
    return response;
  }
  throw new Error("Too many redirects");
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");
  const book = OPEN_COURSEBOOKS.find((b) => b.id === id);
  if (!book) {
    return NextResponse.json({ error: "Unknown coursebook" }, { status: 404 });
  }

  const r2Key = `${R2_CACHE_PREFIX}${book.id}.pdf`;

  // 1. Check Cloudflare R2 cache first
  try {
    const headRes = await s3.send(new HeadObjectCommand({ Bucket: BUCKET, Key: r2Key }));
    if (headRes.ContentLength && headRes.ContentLength > 0) {
      const getRes = await s3.send(new GetObjectCommand({ Bucket: BUCKET, Key: r2Key }));
      const stream = getRes.Body as NodeJS.ReadableStream;
      const headers = new Headers();
      headers.set("Content-Type", getRes.ContentType ?? "application/pdf");
      if (headRes.ContentLength) headers.set("Content-Length", String(headRes.ContentLength));
      headers.set("Content-Disposition", `attachment; filename="${book.fileName}"`);
      headers.set("Cache-Control", "public, max-age=31536000, immutable");
      return new NextResponse(stream as unknown as ReadableStream, { status: 200, headers });
    }
  } catch {
    // Object not cached yet — fall through to mirrors
  }

  // 2. Try each mirror sequentially with browser headers + PDF verification
  const browserHeaders = {
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36",
    "Accept": "application/pdf,*/*",
  };

  let lastError = "No mirrors available";
  for (const url of book.mirrorUrls) {
    let response: Response;
    try {
      response = await fetchWithManualRedirect(url, TIMEOUT_MS, browserHeaders);
    } catch (error) {
      lastError = error instanceof Error ? error.message : "Fetch failed";
      continue;
    }

    if (!response.ok) {
      lastError = `External source returned ${response.status}`;
      continue;
    }

    const contentType = response.headers.get("content-type");
    const body = response.body;
    if (!body) {
      lastError = "No response body";
      continue;
    }

    const reader = body.getReader();
    const { chunks, ok } = await readBodyWithTimeout(reader, TIMEOUT_MS);
    if (!ok || chunks.length === 0) {
      lastError = "Body read timed out or empty";
      continue;
    }

    const firstBytes = chunks[0];
    if (!isPdfContent(contentType, firstBytes)) {
      lastError = "Response was not a valid PDF";
      continue;
    }

    const pdfBytes = Buffer.concat(chunks.map((c) => (c instanceof Buffer ? c : Buffer.from(c))));

    // 3. Cache successful download to R2
    try {
      await s3.send(new PutObjectCommand({
        Bucket: BUCKET,
        Key: r2Key,
        Body: pdfBytes,
        ContentType: contentType ?? "application/pdf",
        CacheControl: "public, max-age=31536000, immutable",
      }));
    } catch {
      // Caching failed — still stream the result to the user
    }

    const headers = new Headers();
    headers.set("Content-Type", contentType ?? "application/pdf");
    headers.set("Content-Length", String(pdfBytes.length));
    headers.set("Content-Disposition", `attachment; filename="${book.fileName}"`);
    headers.set("Cache-Control", "no-store");

    return new NextResponse(pdfBytes, { status: 200, headers });
  }

  // All mirrors failed — return a clear JSON so the frontend can show fallback buttons
  return NextResponse.json(
    {
      available: false,
      reason: "External public-domain host blocked direct download",
      infoUrl: book.infoUrl,
      lastError,
    },
    { status: 502 },
  );
}
