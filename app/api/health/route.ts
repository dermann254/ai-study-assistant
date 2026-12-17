import { NextResponse } from "next/server";
import { isAiConfigured } from "@/lib/ai";

export async function GET() {
  try {
    const aiOk = isAiConfigured();
    return NextResponse.json({
      status: "ok",
      aiConfigured: aiOk,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error("[health] failed:", error);
    return NextResponse.json(
      { status: "error", aiConfigured: false, timestamp: new Date().toISOString() },
      { status: 500 },
    );
  }
}
