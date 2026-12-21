import {
  dbInsert,
  dbSelectOne,
  dbUpdate,
  isDbConfigured,
} from "@/lib/db";

export type Persona = "study" | "work" | "already_here";

export interface Roadmap {
  id: string;
  userId: string;
  persona: Persona;
  goal: string;
  currentLevel: string;
  targetExam: string;
  targetDate: string;
  dailyStudyMinutes: number;
  completionPercent: number;
  milestones: unknown[];
  createdAt: string;
  updatedAt: string;
}

function rowToRoadmap(row: any): Roadmap {
  let milestones: unknown[] = [];
  try {
    const parsed = JSON.parse(row.milestones ?? "[]");
    milestones = Array.isArray(parsed) ? parsed : [];
  } catch {
    milestones = [];
  }
  return {
    id: String(row.id),
    userId: String(row.user_id),
    persona: row.persona as Persona,
    goal: String(row.goal),
    currentLevel: String(row.current_level),
    targetExam: String(row.target_exam),
    targetDate: String(row.target_date),
    dailyStudyMinutes: Number(row.daily_study_minutes ?? 0),
    completionPercent: Number(row.completion_percent ?? 0),
    milestones,
    createdAt: String(row.created_at ?? ""),
    updatedAt: String(row.updated_at ?? ""),
  };
}

/** Get the signed-in user's roadmap, or null when none exists. */
export async function getRoadmap(userId: string): Promise<Roadmap | null> {
  if (!isDbConfigured()) return null;
  try {
    const row = await dbSelectOne("user_roadmaps", "*", "user_id", userId);
    if (!row) return null;
    return rowToRoadmap(row);
  } catch {
    return null;
  }
}

/** Create or replace the user's roadmap. Only one roadmap per user. */
export async function upsertRoadmap(input: {
  userId: string;
  persona: Persona;
  goal: string;
  currentLevel: string;
  targetExam: string;
  targetDate: string;
  dailyStudyMinutes: number;
  milestones: unknown[];
  completionPercent?: number;
}): Promise<Roadmap> {
  if (!isDbConfigured()) {
    throw new Error("Neon is not configured.");
  }
  const now = new Date().toISOString();
  const milestonesJson = JSON.stringify(input.milestones ?? []);
  const existing = await getRoadmap(input.userId);
  const base: Record<string, any> = {
    user_id: input.userId,
    persona: input.persona,
    goal: input.goal,
    current_level: input.currentLevel,
    target_exam: input.targetExam,
    target_date: input.targetDate,
    daily_study_minutes: input.dailyStudyMinutes,
    milestones: milestonesJson,
    updated_at: now,
  };
  if (typeof input.completionPercent === "number") {
    base.completion_percent = input.completionPercent;
  }
  if (existing) {
    await dbUpdate("user_roadmaps", base, "user_id", input.userId);
    return {
      ...existing,
      ...base,
      id: existing.id,
      milestones: input.milestones,
      completionPercent:
        typeof input.completionPercent === "number"
          ? input.completionPercent
          : existing.completionPercent,
      updatedAt: now,
    };
  }
  const id = `rm_${crypto.randomUUID()}`;
  await dbInsert("user_roadmaps", { ...base, id, created_at: now });
  return {
    id,
    userId: input.userId,
    persona: input.persona,
    goal: input.goal,
    currentLevel: input.currentLevel,
    targetExam: input.targetExam,
    targetDate: input.targetDate,
    dailyStudyMinutes: input.dailyStudyMinutes,
    completionPercent:
      typeof input.completionPercent === "number"
        ? input.completionPercent
        : 0,
    milestones: input.milestones ?? [],
    createdAt: now,
    updatedAt: now,
  };
}
