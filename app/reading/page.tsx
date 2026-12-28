import { SiteHeader } from "@/components/SiteHeader";
import { LesenClient } from "@/components/LesenClient";

export default function ReadingPage() {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-[1440px] px-4 pb-24 pt-8 sm:px-6 sm:pt-12 lg:px-10">
        <LesenClient />
      </main>
    </>
  );
}
