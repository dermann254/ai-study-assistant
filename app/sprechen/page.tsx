import { SiteHeader } from "@/components/SiteHeader";
import { SprechenClient } from "@/components/SprechenClient";

export default function SprechenPage() {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-[1440px] px-4 pb-20 pt-8 sm:px-6 sm:pt-12 lg:px-10">
        <SprechenClient />
      </main>
    </>
  );
}
