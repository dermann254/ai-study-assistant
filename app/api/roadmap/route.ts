import { NextResponse } from "next/server";
import { apiError, originAllowed, readJson } from "@/lib/http";
import { getCurrentUser } from "@/lib/auth";
import { upsertRoadmap, getRoadmap, type Persona } from "@/lib/roadmap";

export const runtime = "nodejs";

interface RoadmapBody {
  persona?: Persona;
  goal?: string;
  currentLevel?: string;
  targetExam?: string;
  targetDate?: string;
  dailyStudyMinutes?: number;
  milestones?: unknown[];
}

export async function GET(request: Request) {
  if (!originAllowed(request)) return apiError(403, "bad_origin", "This app does not accept requests from that page.");
  const user = await getCurrentUser();
  if (!user) return apiError(401, "not_authenticated", "Log in first.");
  const roadmap = await getRoadmap(user.id);
  return NextResponse.json({ roadmap });
}

export async function POST(request: Request) {
  if (!originAllowed(request)) return apiError(403, "bad_origin", "This app does not accept requests from that page.");
  const user = await getCurrentUser();
  if (!user) return apiError(401, "not_authenticated", "Log in first.");
  const body = await readJson(request);
  if (!body.ok) return apiError(400, "invalid_json", "The request was not valid JSON.");
  const data = body.data as RoadmapBody;

  const validPersonas = ["study", "work", "already_here"] as const;
  if (!data.persona || !validPersonas.includes(data.persona)) {
    return apiError(400, "invalid_persona", "Choose a valid path.");
  }
  if (typeof data.dailyStudyMinutes !== "number" || data.dailyStudyMinutes < 5) {
    return apiError(400, "invalid_minutes", "Daily study time must be at least 5 minutes.");
  }

  const roadmap = await upsertRoadmap({
    userId: user.id,
    persona: data.persona as Persona,
    goal: String(data.goal ?? ""),
    currentLevel: String(data.currentLevel ?? ""),
    targetExam: String(data.targetExam ?? ""),
    targetDate: String(data.targetDate ?? ""),
    dailyStudyMinutes: data.dailyStudyMinutes,
    milestones: Array.isArray(data.milestones) ? data.milestones : [],
  });

  return NextResponse.json({ ok: true, roadmap });
}
