import { SiteHeader } from "@/components/SiteHeader";
import { SprechenTabs } from "@/components/SprechenTabs";
import { ErrorBoundary } from "@/components/ErrorBoundary";

export default function SprechenPage() {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-[1440px] px-4 pb-20 pt-8 sm:px-6 sm:pt-12 lg:px-10">
        <ErrorBoundary>
        <SprechenTabs />
      </ErrorBoundary>
      </main>
    </>
  );
}
