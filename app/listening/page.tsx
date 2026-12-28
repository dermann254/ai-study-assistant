import { SiteHeader } from "@/components/SiteHeader";
import { HoerenClient } from "@/components/HoerenClient";
import { ErrorBoundary } from "@/components/ErrorBoundary";

export default function ListeningPage() {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-[1440px] px-4 pb-20 pt-8 sm:px-6 sm:pt-12 lg:px-10">
        <ErrorBoundary>
          <HoerenClient />
        </ErrorBoundary>
      </main>
    </>
  );
}
