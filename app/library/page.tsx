import type { Metadata } from "next";
import { SiteHeader } from "@/components/SiteHeader";
import { LibraryClient } from "@/components/LibraryClient";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { isAiConfigured } from "@/lib/ai";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Library",
  description: "Search your own study pages and turn a topic into a tutor session.",
};

export default function LibraryPage() {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-[1440px] px-4 pb-16 pt-8 sm:px-6 sm:pt-12 lg:px-10">
        <ErrorBoundary>
          <LibraryClient configured={isAiConfigured()} />
        </ErrorBoundary>
      </main>
    </>
  );
}
