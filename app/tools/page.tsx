"use client";

import { useState } from "react";
import Link from "next/link";
import { SiteHeader } from "@/components/SiteHeader";
import { useLanguageContext } from "@/lib/language-context";
import { getToolCountry, getToolCountries } from "@/lib/tools-data";
import { ArrowUpRight, Briefcase, Calculator, FileText, Landmark, Wallet } from "lucide-react";

export default function ToolsPage() {
  const { targetConfig } = useLanguageContext();
  const countries = getToolCountries(targetConfig.targetCountries.map((c) => c.code));
  const safeCountries = countries.length > 0 ? countries : [getToolCountry("de")!];
  const [countryCode, setCountryCode] = useState(safeCountries[0].code);

  const country = safeCountries.find((c) => c.code === countryCode) ?? safeCountries[0];
  const regionLabel = targetConfig.regionLabel || country.name;

  const tools = [
    {
      href: "/tools/grade-converter",
      title: "Grade converter",
      desc: `Convert a percentage to the ${country.name} grade scale (${country.grade.scaleName}).`,
      icon: Calculator,
      meta: country.grade.passMark,
    },
    {
      href: "/tools/blocked-account",
      title: "Proof of funds & budget",
      desc: `Estimate the money a visa needs for ${country.name} and add up first-month relocation costs in ${country.currency}.`,
      icon: Landmark,
      meta: `${country.currency} · ${country.proofOfFunds.months} months baseline`,
    },
    {
      href: "/tools/net-salary",
      title: "Net salary estimator",
      desc: `Turn a gross salary into an estimated net salary for ${country.name} with a ${country.salary.taxLabel} breakdown.`,
      icon: Wallet,
      meta: country.salary.label,
    },
    {
      href: "/tools/cv-builder",
      title: "CV builder",
      desc: `Build a CV that follows the ${country.cv.label} convention. Print or save it as PDF.`,
      icon: FileText,
      meta: country.cv.standard,
    },
  ];

  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-[1440px] px-4 pb-20 pt-6 sm:px-6 sm:pt-10 lg:px-10">
        <section className="hero-dark relative overflow-hidden rounded-[0.5rem] border-2 border-[var(--border-panel)] p-5 text-[var(--text-primary)] shadow-hard sm:p-8 lg:p-12">
          <div className="inline-flex items-center gap-2 rounded-[0.2rem] border border-[var(--brand-border)]/70 px-2.5 py-1 text-[0.66rem] font-bold uppercase tracking-[0.16em] text-[var(--accent-text)]">
            <span className="h-1.5 w-1.5 bg-[var(--brand-primary)]" aria-hidden="true" />
            {targetConfig.flag} {targetConfig.name} · {targetConfig.currency}
          </div>
          <h1 className="mt-4 max-w-4xl font-display text-3xl uppercase leading-[0.95] tracking-tight sm:text-5xl">
            {regionLabel} <span className="text-[var(--accent-text)]">life &amp; career tools</span>.
          </h1>
          <p className="mt-4 max-w-2xl text-base leading-relaxed text-[var(--text-secondary)]">
            No login needed. These tools adapt to your active target language and destination country
            {targetConfig.countryList.length > 0 ? `: ${targetConfig.countryList.join(", ")}` : ""}.
          </p>

          <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:max-w-2xl">
            <label className="text-[0.66rem] font-bold uppercase tracking-[0.12em] text-[var(--accent-text)]">
              Destination country
              <select
                value={country.code}
                onChange={(event) => setCountryCode(event.target.value)}
                className="mt-1 block min-h-[46px] w-full rounded-[0.25rem] border-2 border-white/60 bg-[var(--bg-panel)] px-3 py-2 text-sm font-bold text-[var(--text-primary)]"
              >
                {safeCountries.map((item) => (
                  <option key={item.code} value={item.code}>
                    {item.flag} {item.name}
                  </option>
                ))}
              </select>
            </label>
            <div className="rounded-[0.25rem] border border-[var(--brand-border)]/50 bg-white/5 backdrop-blur-lg0 p-3 text-xs text-white/60">
              <p className="font-bold uppercase tracking-[0.1em] text-[var(--accent-text)]">Active setup</p>
              <p className="mt-1">
                {country.currencySymbol} {country.currency} · {country.grade.scaleName}
              </p>
              <p className="mt-1">{country.cv.label}</p>
            </div>
          </div>

          <div className="mt-5 flex flex-wrap gap-2">
            {safeCountries.map((item) => (
              <button
                key={item.code}
                type="button"
                onClick={() => setCountryCode(item.code)}
                aria-pressed={item.code === country.code}
                className={`rounded-[0.2rem] border px-2.5 py-1 text-xs font-bold transition-colors ${
                  item.code === country.code ? "border-[var(--brand-border)] bg-[var(--brand-primary)] text-[var(--brand-primary-text)]" : "border-[var(--brand-border)]/60 bg-white/40 text-[var(--accent-text)] hover:border-[var(--brand-border)]"
                }`}
              >
                {item.flag} {item.name}
              </button>
            ))}
          </div>
        </section>

        <section className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4" aria-label="Life and career tools">
          {tools.map((tool) => {
            const Icon = tool.icon;
            return (
              <Link key={tool.href} href={tool.href} className="card flex flex-col gap-3 p-5 text-[var(--text-primary)] transition-transform hover:-translate-y-0.5 hover:border-[var(--brand-border)]">
                <Icon className="h-6 w-6 text-[var(--text-primary)]" aria-hidden="true" />
                <h2 className="font-display text-xl uppercase leading-none text-[var(--text-primary)]">{tool.title}</h2>
                <p className="text-sm leading-relaxed text-[var(--text-secondary)]">{tool.desc}</p>
                <p className="mt-auto rounded-[0.2rem] border border-white/20 bg-[var(--bg-base)] px-2 py-1 text-[0.65rem] font-bold uppercase tracking-[0.08em] text-[var(--text-secondary)]">
                  {tool.meta}
                </p>
                <span className="inline-flex items-center gap-1 text-xs font-bold uppercase tracking-[0.08em] text-[var(--text-secondary)]">
                  <Briefcase className="h-3.5 w-3.5" aria-hidden="true" /> Open tool <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
              </Link>
            );
          })}
        </section>
      </main>
    </>
  );
}
