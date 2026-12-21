"use client";

import { useEffect, useState } from "react";
import { SiteHeader } from "@/components/SiteHeader";
import { SaveToolButton } from "@/components/SaveToolButton";
import { useLanguageContext } from "@/lib/language-context";
import { getToolCountry, getToolCountries } from "@/lib/tools-data";

type TranscriptScale = "percentage" | "gpa4" | "cgpa5" | "cgpa10";

const SCALE_CONFIG: Record<TranscriptScale, { label: string; nMax: number; nMinDefault: number; quickPills: number[] }> = {
  percentage: { label: "Percentage (0 – 100%)", nMax: 100, nMinDefault: 50, quickPills: [40, 50, 60] },
  gpa4: { label: "4.0 GPA Scale (US / Canada / Kenya)", nMax: 4.0, nMinDefault: 2.0, quickPills: [1.0, 1.5, 2.0] },
  cgpa5: { label: "5.0 CGPA Scale (Nigeria / Germany reverse)", nMax: 5.0, nMinDefault: 2.0, quickPills: [1.5, 2.0, 2.5] },
  cgpa10: { label: "10.0 CGPA Scale (India / Europe)", nMax: 10.0, nMinDefault: 5.0, quickPills: [4.0, 5.0, 6.0] },
};

function bavarianFormula(nd: number, nMax: number, nMin: number): number {
  if (nd < nMin) return 5.0;
  if (nd >= nMax) return 1.0;
  const grade = 1 + (3 * (nMax - nd)) / (nMax - nMin);
  return Math.max(1.0, Math.min(5.0, grade));
}

function pradikat(grade: number): { label: string; insight: string } {
  if (grade <= 1.5) return { label: "Sehr gut (Very Good)", insight: "Competitive for top TU9 universities & DAAD scholarships" };
  if (grade <= 2.5) return { label: "Gut (Good)", insight: "Meets standard German Master's degree admission requirement (≤ 2.5)" };
  if (grade <= 3.5) return { label: "Befriedigend (Satisfactory)", insight: "Eligible for open-admission (Zulassungsfrei) programs" };
  return { label: "Ausreichend (Sufficient)", insight: "Minimum passing grade" };
}

export default function GradeConverterPage() {
  const { targetConfig } = useLanguageContext();
  const countries = getToolCountries(targetConfig.targetCountries.map((c) => c.code));
  const safeCountries = countries.length > 0 ? countries : [getToolCountry("de")!];
  const [countryCode, setCountryCode] = useState(safeCountries[0].code);
  const [scale, setScale] = useState<TranscriptScale>("percentage");
  const [grade, setGrade] = useState("80");
  const [nMin, setNMin] = useState(String(SCALE_CONFIG.percentage.nMinDefault));

  useEffect(() => {
    if (!safeCountries.some((c) => c.code === countryCode)) setCountryCode(safeCountries[0].code);
  }, [countries, countryCode]);

  useEffect(() => {
    setNMin(String(SCALE_CONFIG[scale].nMinDefault));
  }, [scale]);

  const country = safeCountries.find((c) => c.code === countryCode) ?? safeCountries[0];
  const cfg = SCALE_CONFIG[scale];
  const nMax = cfg.nMax;
  const nMinNum = Number(nMin);
  const gradeNum = Number(grade);
  const valid = Number.isFinite(gradeNum) && gradeNum >= 0 && gradeNum <= nMax && Number.isFinite(nMinNum) && nMinNum > 0 && nMinNum < nMax;

  // Determine destination conversion
  let resultValue = "";
  let resultDetail = "";
  let passed = false;
  let pradikatLabel = "";
  let pradikatInsight = "";

  if (valid) {
    const isGermanDest = country.code === "de" || country.code === "at" || country.code === "ch";
    if (isGermanDest) {
      const g = bavarianFormula(gradeNum, nMax, nMinNum);
      resultValue = g.toFixed(2);
      passed = g < 5.0;
      if (g >= 5.0) {
        resultDetail = "Below pass mark · fail (Nicht ausreichend)";
      } else {
        resultDetail = "Modified Bavarian formula";
        const p = pradikat(g);
        pradikatLabel = p.label;
        pradikatInsight = p.insight;
      }
    } else if (country.code === "fr" || country.code === "be") {
      // France: map [N_min, N_max] -> [10, 20]
      const frac = (gradeNum - nMinNum) / (nMax - nMinNum);
      const fr = 10 + frac * 10;
      resultValue = fr.toFixed(2);
      passed = fr >= 10;
      if (fr >= 16) resultDetail = "Très Bien (≥ 16)";
      else if (fr >= 14) resultDetail = "Bien (≥ 14)";
      else if (fr >= 12) resultDetail = "Assez Bien (≥ 12)";
      else if (fr >= 10) resultDetail = "Passable (≥ 10)";
      else resultDetail = "Below pass";
    } else if (country.code === "it") {
      // Italy: map [N_min, N_max] -> [18, 30]
      const frac = (gradeNum - nMinNum) / (nMax - nMinNum);
      const it = 18 + frac * 12;
      const clamped = Math.min(30, Math.max(0, it));
      if (clamped >= 30 && gradeNum >= nMax * 0.95) {
        resultValue = "30 e lode";
        resultDetail = "With honours (110 e lode track)";
      } else {
        resultValue = `${clamped.toFixed(1)} / 30`;
        resultDetail = "18–30 scale · thesis track up to 110 e lode";
      }
      const degreeScore = Math.round((clamped / 30) * 110);
      resultDetail += ` · est. degree score ${degreeScore}/110`;
      passed = clamped >= 18;
    } else if (country.code === "es" || country.code === "mx" || country.code === "ar") {
      // Spain: map [N_min, N_max] -> [5, 10]
      const frac = (gradeNum - nMinNum) / (nMax - nMinNum);
      const sp = 5 + frac * 5;
      const clamped = Math.min(10, Math.max(0, sp));
      resultValue = clamped.toFixed(2);
      passed = clamped >= 5;
      if (clamped >= 9) resultDetail = "Sobresaliente (≥ 9)";
      else if (clamped >= 7) resultDetail = "Notable (≥ 7)";
      else if (clamped >= 5) resultDetail = "Aprobado (≥ 5)";
      else resultDetail = "Below pass";
    } else if (country.code === "jp") {
      // Japan: 4.0 GPA + letter
      const frac = (gradeNum - nMinNum) / (nMax - nMinNum);
      const gpa = Math.min(4, Math.max(0, frac * 4));
      const letter = frac >= 0.9 ? "S" : frac >= 0.8 ? "A" : frac >= 0.7 ? "B" : frac >= 0.6 ? "C" : "F";
      resultValue = `${letter} · ${gpa.toFixed(2)} GPA`;
      resultDetail = "S 90+ · A 80+ · B 70+ · C 60+";
      passed = frac >= 0.6;
    } else {
      // Default: percentage + letter
      const frac = (gradeNum - nMinNum) / (nMax - nMinNum);
      const pct = Math.min(100, Math.max(0, frac * 100));
      const letter = pct >= 80 ? "A" : pct >= 70 ? "B" : pct >= 60 ? "C" : pct >= 50 ? "D" : "F";
      resultValue = `${Math.round(pct)}% (${letter})`;
      resultDetail = "Percentage / letter grade";
      passed = pct >= 50;
    }
  }

  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-[1440px] px-4 pb-20 pt-6 sm:px-6 sm:pt-10 lg:px-10">
        <section className="hero-dark relative overflow-hidden rounded-[0.5rem] border-2 border-ink p-5 text-surface shadow-hard sm:p-8 lg:p-12">
          <div className="inline-flex items-center gap-2 rounded-[0.2rem] border border-[var(--brand-border)]/70 px-2.5 py-1 text-[0.66rem] font-bold uppercase tracking-[0.16em] text-[var(--brand-primary)]">
            <span className="h-1.5 w-1.5 bg-[var(--brand-primary)]" aria-hidden="true" />
            Grade converter · {targetConfig.flag} {targetConfig.name} · {targetConfig.currency}
          </div>
          <h1 className="mt-4 max-w-4xl font-display text-3xl uppercase leading-[0.95] tracking-tight sm:text-5xl">
            Convert a grade to <span className="text-[var(--brand-primary)]">{country.name}</span>.
          </h1>
          <p className="mt-4 max-w-2xl text-base leading-relaxed text-surface/80">{country.grade.description}</p>
        </section>

        <section className="mt-10 card rounded-[0.5rem] p-5 text-ink sm:p-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.08em] text-ink-soft">Destination country</p>
              <select
                value={country.code}
                onChange={(e) => setCountryCode(e.target.value)}
                className="mt-1 min-h-[46px] w-full rounded-[0.25rem] border-2 border-surface/50 bg-transparent px-4 py-3 text-sm font-bold text-ink"
              >
                {countries.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.flag} {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.08em] text-ink-soft">Home transcript scale</p>
              <select
                value={scale}
                onChange={(e) => setScale(e.target.value as TranscriptScale)}
                className="mt-1 min-h-[46px] w-full rounded-[0.25rem] border-2 border-surface/50 bg-transparent px-4 py-3 text-sm font-bold text-ink"
              >
                {Object.entries(SCALE_CONFIG).map(([key, cfg]) => (
                  <option key={key} value={key}>
                    {cfg.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-xs font-bold uppercase tracking-[0.08em] text-ink-soft" htmlFor="grade">
                Your grade (0 – {nMax})
              </label>
              <input
                id="grade"
                type="text"
                inputMode="decimal"
                value={grade}
                onChange={(e) => setGrade(e.target.value)}
                className="mt-1 min-h-[46px] w-full rounded-[0.25rem] border-2 border-surface/50 bg-transparent px-4 py-3 text-sm font-bold text-ink"
              />
            </div>
            <div>
              <label className="text-xs font-bold uppercase tracking-[0.08em] text-ink-soft" htmlFor="nmin">
                Minimum pass mark (N_min)
              </label>
              <input
                id="nmin"
                type="text"
                inputMode="decimal"
                value={nMin}
                onChange={(e) => setNMin(e.target.value)}
                className="mt-1 min-h-[46px] w-full rounded-[0.25rem] border-2 border-surface/50 bg-transparent px-4 py-3 text-sm font-bold text-ink"
              />
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {cfg.quickPills.map((pill) => (
                  <button
                    key={pill}
                    type="button"
                    onClick={() => setNMin(String(pill))}
                    className="rounded-[0.2rem] border border-ink/30 bg-canvas px-2 py-0.5 text-xs font-bold text-ink hover:bg-[var(--brand-primary)]/40"
                  >
                    {pill}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-4">
            <div className="flex-1 rounded-[0.25rem] border-2 border-ink bg-canvas p-4">
              <p className="text-xs font-bold uppercase tracking-[0.08em] text-ink-soft">{country.grade.scaleName}</p>
              {valid ? (
                <>
                  <p className={`mt-1 text-3xl font-bold ${passed ? "text-mint-deep" : "text-coral-deep"}`}>
                    {resultValue}
                    <span className="ml-2 text-xs font-bold uppercase text-ink-soft">{passed ? "Pass" : "Below pass"}</span>
                  </p>
                  {resultDetail ? <p className="mt-1 text-xs text-ink-soft">{resultDetail}</p> : null}
                  {pradikatLabel ? (
                    <div className="mt-3 rounded-[0.25rem] border-2 border-[var(--brand-border)] bg-[var(--brand-primary)]/10 p-3">
                      <p className="text-sm font-bold text-ink">{pradikatLabel}</p>
                      <p className="mt-1 text-xs text-ink-soft">{pradikatInsight}</p>
                    </div>
                  ) : null}
                </>
              ) : (
                <p className="mt-1 text-sm text-ink-soft">Enter a valid grade between 0 and {nMax} with a pass mark between 0 and {nMax}.</p>
              )}
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-ink-soft">
              Modified Bavarian formula: Grade = 1 + 3 × (N_max − N_d) / (N_max − N_min). N_min = {nMinNum}, N_max = {nMax}.
            </p>
            <SaveToolButton storageKey={`grade-${country.code}`} data={{ country: country.code, scale, grade, nMin, resultValue }} />
          </div>
        </section>

        <section className="mt-6 card rounded-[0.5rem] p-5 text-ink sm:p-6">
          <p className="eyebrow">Scale guide</p>
          <div className="mt-4 grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-3">
            {[
              ["Germany", "1.0 (best) – 4.0 (pass) · Bavarian formula"],
              ["France / Belgium", "0–20 · 10 is pass"],
              ["Spain / Mexico", "0–10 · 5 is pass (6 in Mexico)"],
              ["Italy", "18–30 · 30 e lode · thesis 110 e lode"],
              ["Portugal / Brazil", "Portugal 0–20 · Brazil 0–10 (6 pass)"],
              ["Japan", "S / A / B / C · 4.0 GPA"],
              ["UAE / Saudi / Egypt / Global", "4.0 GPA + percentage"],
            ].map(([label, detail]) => (
              <div key={label} className="rounded-[0.25rem] border-2 border-ink bg-canvas p-3">
                <p className="text-xs font-bold uppercase tracking-[0.08em] text-ink">{label}</p>
                <p className="mt-1 text-xs text-ink-soft">{detail}</p>
              </div>
            ))}
          </div>
        </section>
      </main>
    </>
  );
}
