import { NextResponse } from "next/server";
import { getSttConfig, SttError, transcribeAudio } from "@/lib/stt";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

const MAX_AUDIO_BYTES = 15 * 1024 * 1024;

export async function GET() {
  const config = getSttConfig();
  return NextResponse.json({
    configured: config !== null,
    provider: config?.provider ?? null,
  });
}

export async function POST(request: Request) {
  try {
    const config = getSttConfig();
    if (!config) {
      return NextResponse.json(
        { error: "Voice transcription is not configured on this server. Type instead.", configured: false },
        { status: 503 },
      );
    }

    let form: FormData;
    try {
      form = await request.formData();
    } catch {
      return NextResponse.json({ error: "Send the recording as form data." }, { status: 400 });
    }

    const audio = form.get("audio");
    if (!audio || typeof audio === "string" || typeof (audio as Blob).arrayBuffer !== "function") {
      return NextResponse.json({ error: "No audio was recorded." }, { status: 400 });
    }
    const blob = audio as Blob;
    if (blob.size === 0) {
      return NextResponse.json({ error: "No audio was recorded." }, { status: 400 });
    }
    if (blob.size > MAX_AUDIO_BYTES) {
      return NextResponse.json({ error: "That recording is too long. Keep it under 15 MB." }, { status: 413 });
    }

    const rawLanguage = form.get("language");
    const language = typeof rawLanguage === "string" ? rawLanguage : "en";
    const buffer = Buffer.from(await blob.arrayBuffer());
    const text = await transcribeAudio({
      audio: buffer,
      mimeType: blob.type || "audio/wav",
      language,
    });

    return NextResponse.json({ text });
  } catch (error) {
    if (error instanceof SttError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("[stt] transcription failed:", error);
    return NextResponse.json({ error: "Could not transcribe the recording. Try again or type." }, { status: 500 });
  }
}
