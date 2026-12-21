import { NextResponse } from "next/server";
import { OPEN_COURSEBOOKS } from "@/src/config/openCoursebooks";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");
  const book = OPEN_COURSEBOOKS.find((b) => b.id === id);
  if (!book) {
    return NextResponse.json({ error: "Unknown coursebook" }, { status: 404 });
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 25000);

  try {
    const response = await fetch(book.pdfUrl, {
      redirect: "follow",
      signal: controller.signal,
      headers: {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
        "Accept": "application/pdf,*/*",
      },
    });

    if (!response.ok) {
      clearTimeout(timeout);
      return NextResponse.json(
        { error: `External source returned ${response.status}` },
        { status: 502 }
      );
    }

    clearTimeout(timeout);

    const headers = new Headers();
    const contentType = response.headers.get("content-type");
    if (contentType) headers.set("Content-Type", contentType);
    const contentLength = response.headers.get("content-length");
    if (contentLength) headers.set("Content-Length", contentLength);
    headers.set("Content-Disposition", `attachment; filename="${book.fileName}"`);
    headers.set("Cache-Control", "no-store");

    // Stream the response body directly back to the client
    return new NextResponse(response.body, {
      status: 200,
      headers,
    });
  } catch (error) {
    clearTimeout(timeout);
    const message = error instanceof Error ? error.message : "Fetch failed";
    return NextResponse.json(
      { error: `Failed to download from source: ${message}` },
      { status: 502 }
    );
  }
}