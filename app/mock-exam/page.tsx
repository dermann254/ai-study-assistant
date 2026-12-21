import type { Metadata } from "next";
import { SiteHeader } from "@/components/SiteHeader";
import { MockExamClient } from "@/components/MockExamClient";
import { ErrorBoundary } from "@/components/ErrorBoundary";

export const metadata: Metadata = {
  title: "Mock Exam Simulator",
  description: "Take a full CEFR mock exam with reading, listening, writing, speaking and an examiner report.",
};

export default function MockExamPage() {
  return (
    <>
      <SiteHeader />
      <ErrorBoundary>
        <MockExamClient />
      </ErrorBoundary>
    </>
  );
}
