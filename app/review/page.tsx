import type { Metadata } from "next";
import { SiteHeader } from "@/components/SiteHeader";
import { ReviewClient } from "@/components/ReviewClient";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { isAiConfigured } from "@/lib/ai";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Review",
  description: "Saved fixes from your tutor sessions, with spaced review.",
};

export default function ReviewPage() {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-[1440px] px-4 pb-16 pt-8 sm:px-6 sm:pt-12 lg:px-10">
        <ErrorBoundary>
          <ReviewClient configured={isAiConfigured()} />
        </ErrorBoundary>
      </main>
    </>
  );
}
