import { SiteHeader } from "@/components/SiteHeader";
import { SchreibenClient } from "@/components/SchreibenClient";

export default function SchreibenPage() {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-[1440px] px-4 pb-20 pt-8 sm:px-6 sm:pt-12 lg:px-10">
        <SchreibenClient />
      </main>
    </>
  );
}
