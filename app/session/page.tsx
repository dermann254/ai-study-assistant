import type { Metadata } from "next";
import { SessionClient } from "@/components/SessionClient";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import type { SessionMode } from "@/lib/types";

export const metadata: Metadata = {
  title: "Session",
  description: "Talk with your language tutor.",
};

export default async function SessionPage({
  searchParams,
}: {
  searchParams: Promise<{ mode?: string | string[] }>;
}) {
  const params = await searchParams;
  const raw = Array.isArray(params.mode) ? params.mode[0] : params.mode;
  const initialMode: SessionMode = raw === "materials" ? "materials" : raw === "review" ? "review" : "free";
  return (
    <ErrorBoundary>
      <SessionClient initialMode={initialMode} />
    </ErrorBoundary>
  );
}
