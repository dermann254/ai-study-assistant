import Link from "next/link";
import { SiteHeader } from "@/components/SiteHeader";

export default function NotFound() {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto flex max-w-2xl flex-col items-start px-4 py-16 sm:px-6">
        <span className="font-display text-7xl leading-none text-red-500 sm:text-8xl" aria-hidden="true">
          404
        </span>
        <p className="eyebrow mt-5">Lost page</p>
        <h1 className="mt-4 font-display text-4xl uppercase leading-[0.95] tracking-tight sm:text-5xl">
          This page walked into a lamppost.
        </h1>
        <p className="mt-4 max-w-lg text-lg leading-relaxed text-[var(--text-secondary)]">
          That address does not exist in Say It Again. Go back to your study desk and pick up where you left off.
        </p>
        <Link href="/" className="btn btn-primary mt-7">
          Back to Home
        </Link>
      </main>
    </>
  );
}
