"use client";

import { useEffect, useMemo, useState } from "react";
import { SiteHeader } from "@/components/SiteHeader";
import { useLanguageContext } from "@/lib/language-context";
import { getToolCountry, getToolCountries } from "@/lib/tools-data";
import { calculateFrance, calculateSpain, calculateItaly, calculatePortugal, calculateJapan, calculateUAE } from "@/lib/tax-calculations";
import { getSalaryCountries } from "@/lib/salary-calculators/countries";
import { calculateGermany2026 } from "@/lib/salary-calculators/germany-2026";

const BBG_RENTE = 90600;
const BBG_KV = 62100;

export default function NetSalaryPage() {
  const { targetConfig } = useLanguageContext();
  const countries = getSalaryCountries(targetConfig.targetCountries.map((c) => c.code));
  const safeCountries = countries.length > 0 ? countries : [getToolCountry("de")!];
  const [countryCode, setCountryCode] = useState(safeCountries[0].code);
  const [gross, setGross] = useState("55000");
  const [isAnnual, setIsAnnual] = useState(true);
  const [taxClass, setTaxClass] = useState("1");
  const [state, setState] = useState("nw");
  const [churchTax, setChurchTax] = useState(false);
  const [healthInsurance, setHealthInsurance] = useState<"gkv" | "pkv">("gkv");
  const [children, setChildren] = useState(false);
  const [age23Plus, setAge23Plus] = useState(true);
  const [zusatzbeitrag, setZusatzbeitrag] = useState("2.5");
  const [pkvPremium, setPkvPremium] = useState("400");
  const [franceCadre, setFranceCadre] = useState(true);
  const [franceChildren, setFranceChildren] = useState(0);
  const [spainPagas, setSpainPagas] = useState(14);
  const [uaeYears, setUaeYears] = useState(3);

  const country = safeCountries.find((c) => c.code === countryCode) ?? safeCountries[0];
  const effectiveCountryCode = country.code;
  useEffect(() => {
    if (countryCode !== effectiveCountryCode) setCountryCode(effectiveCountryCode);
  }, [countryCode, effectiveCountryCode]);

  const result = useMemo(() => {
    const grossNum = Math.max(0, Number(gross) || 0);
    const annualGross = isAnnual ? grossNum : grossNum * 12;
    const monthlyGross = annualGross / 12;

    if (effectiveCountryCode === "fr") {
      const r = calculateFrance(annualGross, franceCadre, franceChildren);
      return { ...r, blueCardEligible: false, blueCardThreshold: 0 };
    }
    if (effectiveCountryCode === "es") {
      const r = calculateSpain(annualGross, spainPagas);
      return { ...r, blueCardEligible: false, blueCardThreshold: 0 };
    }
    if (effectiveCountryCode === "it") {
      const r = calculateItaly(annualGross);
      return { ...r, blueCardEligible: false, blueCardThreshold: 0 };
    }
    if (effectiveCountryCode === "pt") {
      const r = calculatePortugal(annualGross);
      return { ...r, blueCardEligible: false, blueCardThreshold: 0 };
    }
    if (effectiveCountryCode === "jp") {
      const r = calculateJapan(annualGross);
      return { ...r, blueCardEligible: false, blueCardThreshold: 0 };
    }
    if (effectiveCountryCode === "ae") {
      const r = calculateUAE(annualGross, uaeYears);
      return { ...r, blueCardEligible: false, blueCardThreshold: 0 };
    }

    const deResult = calculateGermany2026({
      grossMonthly: monthlyGross,
      isAnnual: false,
      taxClass,
      state,
      churchTax,
      healthInsurance,
      zusatzbeitrag: zusatzbeitrag.trim() && Number.isFinite(Number(zusatzbeitrag)) ? Math.max(0, Number(zusatzbeitrag)) : 2.5,
      pkvPremium: Number(pkvPremium) || 0,
      children,
      age23Plus,
      saxony: state === "sn",
    });

    return {
      monthlyGross: deResult.monthlyGross,
      annualGross: deResult.annualGross,
      monthlyNet: deResult.monthlyNet,
      annualNet: deResult.annualNet,
      deductions: [
        { label: "Income Tax (Lohnsteuer)", amount: deResult.incomeTax },
        { label: "Solidarity Surcharge (Soli)", amount: deResult.soli },
        ...(churchTax ? [{ label: "Church Tax (Kirchensteuer)", amount: deResult.churchTaxAmount }] : []),
        { label: "Pension Insurance (Rentenversicherung)", amount: deResult.pension },
        { label: "Unemployment Insurance (Arbeitslosenversicherung)", amount: deResult.unemployment },
        { label: "Health Insurance (Krankenversicherung)", amount: deResult.health },
        { label: "Long-Term Care (Pflegeversicherung)", amount: deResult.care },
      ],
      effectiveRate: deResult.effectiveRate,
            blueCardEligible: deResult.blueCardEligible,
      blueCardThreshold: deResult.blueCardThreshold,
      blueCardGap: deResult.blueCardGap,
    };
  }, [gross, isAnnual, taxClass, state, churchTax, healthInsurance, children, age23Plus, effectiveCountryCode, franceCadre, franceChildren, spainPagas, uaeYears, zusatzbeitrag, pkvPremium]);

  const fmt = (v: number) => country.currencySymbol ? country.currencySymbol + Math.round(v).toLocaleString("en-US") : "EUR " + Math.round(v).toLocaleString("en-US");

  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-[1440px] px-4 pb-20 pt-6 sm:px-6 sm:pt-10 lg:px-10">
        <section className="hero-dark relative overflow-hidden rounded-[0.5rem] border-2 border-[var(--border-panel)] p-5 text-[var(--text-primary)] shadow-hard sm:p-8 lg:p-12">
          <div className="inline-flex items-center gap-2 rounded-[0.2rem] border border-[var(--brand-border)]/70 px-2.5 py-1 text-[0.66rem] font-bold uppercase tracking-[0.16em] text-[var(--accent-text)]">
            <span className="h-1.5 w-1.5 bg-[var(--brand-primary)]" aria-hidden="true" />
            Net salary
          </div>
          <h1 className="mt-4 max-w-4xl font-display text-3xl uppercase leading-[0.95] tracking-tight sm:text-5xl">
            {country.name} <span className="text-[var(--accent-text)]">Net Salary Calculator</span>.
          </h1>
          <p className="mt-4 max-w-2xl text-base leading-relaxed text-[var(--text-secondary)]">
            Calculate your real take-home pay with estimated tax and social insurance deductions. Only countries with a dedicated calculator are listed.
          </p>
        </section>

        <section className="mt-10 card rounded-[0.5rem] p-5 text-[var(--text-primary)] sm:p-6">
          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.08em] text-[var(--text-secondary)]">Country</p>
              <select
                value={countryCode}
                onChange={(e) => setCountryCode(e.target.value)}
                className="mt-1 min-h-[46px] w-full rounded-[0.25rem] border-2 border-white/50 bg-transparent px-4 py-3 text-sm font-bold text-[var(--text-primary)]"
              >
                {safeCountries.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.flag} {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-xs font-bold uppercase tracking-[0.08em] text-[var(--text-secondary)]" htmlFor="gross">
                Gross salary
              </label>
              <input
                id="gross"
                type="number"
                min={0}
                value={gross}
                onChange={(e) => setGross(e.target.value)}
                className="mt-1 min-h-[46px] w-full rounded-[0.25rem] border-2 border-white/50 bg-transparent px-4 py-3 text-sm font-bold text-[var(--text-primary)]"
              />
            </div>
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.08em] text-[var(--text-secondary)]">Period</p>
              <div className="mt-1 flex gap-2">
                <button
                  type="button"
                  onClick={() => setIsAnnual(true)}
                  className={"min-h-[46px] flex-1 rounded-[0.25rem] border-2 px-3 py-2 text-sm font-bold " + (isAnnual ? "border-[var(--border-panel)] bg-[var(--bg-base)] text-[var(--text-secondary)]" : "border-white/50 text-[var(--text-primary)]")}
                >
                  Annual
                </button>
                <button
                  type="button"
                  onClick={() => setIsAnnual(false)}
                  className={"min-h-[46px] flex-1 rounded-[0.25rem] border-2 px-3 py-2 text-sm font-bold " + (!isAnnual ? "border-[var(--border-panel)] bg-[var(--bg-base)] text-[var(--text-secondary)]" : "border-white/50 text-[var(--text-primary)]")}
                >
                  Monthly
                </button>
              </div>
            </div>
          </div>

          {countryCode === "de" && (
            <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <label className="text-xs font-bold uppercase tracking-[0.08em] text-[var(--text-secondary)]" htmlFor="taxClass">
                  Tax class (Steuerklasse)
                </label>
                <select
                  id="taxClass"
                  value={taxClass}
                  onChange={(e) => setTaxClass(e.target.value)}
                  className="mt-1 min-h-[46px] w-full rounded-[0.25rem] border-2 border-white/50 bg-transparent px-4 py-3 text-sm font-bold text-[var(--text-primary)]"
                >
                  {[1, 2, 3, 4, 5, 6].map((c) => (
                    <option key={c} value={String(c)}>Steuerklasse {c}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-xs font-bold uppercase tracking-[0.08em] text-[var(--text-secondary)]" htmlFor="state">
                  Federal state (Bundesland)
                </label>
                <select
                  id="state"
                  value={state}
                  onChange={(e) => setState(e.target.value)}
                  className="mt-1 min-h-[46px] w-full rounded-[0.25rem] border-2 border-white/50 bg-transparent px-4 py-3 text-sm font-bold text-[var(--text-primary)]"
                >
                  <option value="nw">North Rhine-Westphalia (9%)</option>
                  <option value="by">Bavaria (8%)</option>
                  <option value="bw">Baden-Wuerttemberg (8%)</option>
                  <option value="be">Berlin (9%)</option>
                  <option value="he">Hesse (9%)</option>
                  <option value="sn">Saxony (9%, higher care share)</option>
                </select>
              </div>
              <div>
                <label className="text-xs font-bold uppercase tracking-[0.08em] text-[var(--text-secondary)]" htmlFor="health">
                  Health insurance
                </label>
                <select
                  id="health"
                  value={healthInsurance}
                  onChange={(e) => setHealthInsurance(e.target.value as "gkv" | "pkv")}
                  className="mt-1 min-h-[46px] w-full rounded-[0.25rem] border-2 border-white/50 bg-transparent px-4 py-3 text-sm font-bold text-[var(--text-primary)]"
                >
                  <option value="gkv">Statutory (GKV)</option>
                  <option value="pkv">Private (PKV)</option>
                </select>
              </div>
              <div className="flex flex-col gap-2">
                <label className="inline-flex min-h-[42px] items-center gap-2 rounded-[0.25rem] border-2 border-white/25 bg-[var(--bg-base)] px-3 py-2 text-xs font-bold uppercase tracking-[0.06em] text-[var(--text-primary)]">
                  <input type="checkbox" checked={churchTax} onChange={(e) => setChurchTax(e.target.checked)} />
                  Church tax (Kirchensteuer)
                </label>
                <label className="inline-flex min-h-[42px] items-center gap-2 rounded-[0.25rem] border-2 border-white/25 bg-[var(--bg-base)] px-3 py-2 text-xs font-bold uppercase tracking-[0.06em] text-[var(--text-primary)]">
                  <input type="checkbox" checked={children} onChange={(e) => setChildren(e.target.checked)} />
                  Has children
                </label>
                <label className="inline-flex min-h-[42px] items-center gap-2 rounded-[0.25rem] border-2 border-white/25 bg-[var(--bg-base)] px-3 py-2 text-xs font-bold uppercase tracking-[0.06em] text-[var(--text-primary)]">
                  <input type="checkbox" checked={age23Plus} onChange={(e) => setAge23Plus(e.target.checked)} />
                  Age 23+ (care surcharge)
                </label>
              </div>
            </div>
          )}

          {countryCode === "de" && healthInsurance === "gkv" && (
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <div>
                <label className="text-xs font-bold uppercase tracking-[0.08em] text-[var(--text-secondary)]" htmlFor="zusatz">Zusatzbeitrag (%)</label>
                <input id="zusatz" type="number" step="0.1" min={0} value={zusatzbeitrag} onChange={(e) => setZusatzbeitrag(e.target.value)} className="mt-1 min-h-[46px] w-full rounded-[0.25rem] border-2 border-white/50 bg-transparent px-4 py-3 text-sm font-bold text-[var(--text-primary)]" />
              </div>
            </div>
          )}

          {countryCode === "de" && healthInsurance === "pkv" && (
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <div>
                <label className="text-xs font-bold uppercase tracking-[0.08em] text-[var(--text-secondary)]" htmlFor="pkv">PKV monthly premium</label>
                <input id="pkv" type="number" min={0} value={pkvPremium} onChange={(e) => setPkvPremium(e.target.value)} className="mt-1 min-h-[46px] w-full rounded-[0.25rem] border-2 border-white/50 bg-transparent px-4 py-3 text-sm font-bold text-[var(--text-primary)]" />
              </div>
            </div>
          )}

          {countryCode === "fr" && (
            <div className="mt-6 grid gap-4 sm:grid-cols-2">
              <div>
                <label className="text-xs font-bold uppercase tracking-[0.08em] text-[var(--text-secondary)]" htmlFor="franceCadre">
                  Employee category
                </label>
                <select
                  id="franceCadre"
                  value={franceCadre ? "cadre" : "non-cadre"}
                  onChange={(e) => setFranceCadre(e.target.value === "cadre")}
                  className="mt-1 min-h-[46px] w-full rounded-[0.25rem] border-2 border-white/50 bg-transparent px-4 py-3 text-sm font-bold text-[var(--text-primary)]"
                >
                  <option value="cadre">Cadre (executive)</option>
                  <option value="non-cadre">Non-Cadre</option>
                </select>
              </div>
              <div>
                <label className="text-xs font-bold uppercase tracking-[0.08em] text-[var(--text-secondary)]" htmlFor="franceChildren">
                  Number of children (for tax quotient)
                </label>
                <input
                  id="franceChildren"
                  type="number"
                  min={0}
                  max={6}
                  value={franceChildren}
                  onChange={(e) => setFranceChildren(Number(e.target.value) || 0)}
                  className="mt-1 min-h-[46px] w-full rounded-[0.25rem] border-2 border-white/50 bg-transparent px-4 py-3 text-sm font-bold text-[var(--text-primary)]"
                />
              </div>
            </div>
          )}

          {countryCode === "es" && (
            <div className="mt-6 grid gap-4 sm:grid-cols-2">
              <div>
                <label className="text-xs font-bold uppercase tracking-[0.08em] text-[var(--text-secondary)]" htmlFor="spainPagas">
                  Number of pagas (payment months)
                </label>
                <select
                  id="spainPagas"
                  value={spainPagas}
                  onChange={(e) => setSpainPagas(Number(e.target.value))}
                  className="mt-1 min-h-[46px] w-full rounded-[0.25rem] border-2 border-white/50 bg-transparent px-4 py-3 text-sm font-bold text-[var(--text-primary)]"
                >
                  <option value={12}>12 pagas</option>
                  <option value={14}>14 pagas (extra in June & December)</option>
                </select>
              </div>
            </div>
          )}

          {countryCode === "ae" && (
            <div className="mt-6 grid gap-4 sm:grid-cols-2">
              <div>
                <label className="text-xs font-bold uppercase tracking-[0.08em] text-[var(--text-secondary)]" htmlFor="uaeYears">
                  Years of service (for gratuity)
                </label>
                <input
                  id="uaeYears"
                  type="number"
                  min={0}
                  max={30}
                  value={uaeYears}
                  onChange={(e) => setUaeYears(Number(e.target.value) || 0)}
                  className="mt-1 min-h-[46px] w-full rounded-[0.25rem] border-2 border-white/50 bg-transparent px-4 py-3 text-sm font-bold text-[var(--text-primary)]"
                />
              </div>
            </div>
          )}

          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-[0.25rem] border-2 border-[var(--border-panel)] bg-[var(--bg-panel)] backdrop-blur-lg p-4">
              <p className="text-xs font-bold uppercase tracking-[0.08em] text-[var(--text-secondary)]">Monthly gross (Brutto)</p>
              <p className="mt-1 font-display text-2xl text-[var(--text-primary)]">{fmt(result.monthlyGross)}</p>
            </div>
            <div className="rounded-[0.25rem] border-2 border-[var(--border-panel)] bg-[var(--bg-panel)] backdrop-blur-lg p-4">
              <p className="text-xs font-bold uppercase tracking-[0.08em] text-[var(--text-secondary)]">Monthly net (Netto)</p>
              <p className="mt-1 font-display text-2xl text-[var(--accent-text)]">{fmt(result.monthlyNet)}</p>
            </div>
            <div className="rounded-[0.25rem] border-2 border-[var(--border-panel)] bg-[var(--bg-panel)] backdrop-blur-lg p-4">
              <p className="text-xs font-bold uppercase tracking-[0.08em] text-[var(--text-secondary)]">Annual net</p>
              <p className="mt-1 font-display text-2xl text-[var(--text-primary)]">{fmt(result.annualNet)}</p>
            </div>
            <div className="rounded-[0.25rem] border-2 border-[var(--border-panel)] bg-[var(--bg-base)] p-4 text-[var(--text-secondary)]">
              <p className="text-xs font-bold uppercase tracking-[0.08em] text-[var(--accent-text)]">Effective deduction %</p>
              <p className="mt-1 font-display text-2xl text-[var(--accent-text)]">{result.effectiveRate.toFixed(1)}%</p>
            </div>
          </div>

          {countryCode !== "ae" && (
            <div className="mt-6">
              <p className="eyebrow">Itemized payslip (employee share)</p>
              <div className="mt-3 overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b-2 border-[var(--border-panel)]">
                      <th className="py-2 text-left font-bold">Deduction</th>
                      <th className="py-2 text-right font-bold">Monthly</th>
                    </tr>
                  </thead>
                  <tbody>
                    {result.deductions.map((d, i) => (
                      <tr key={i} className="border-b border-white/20">
                        <td className="py-2">{d.label}</td>
                        <td className="py-2 text-right tabular-nums">{fmt(d.amount)}</td>
                      </tr>
                    ))}
                    <tr className="border-t-2 border-[var(--border-panel)] font-bold">
                      <td className="py-2">Total deductions</td>
                      <td className="py-2 text-right tabular-nums">
                        {fmt(result.deductions.reduce((s, d) => s + d.amount, 0))}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
              {countryCode === "de" && (
                <div className="mt-4 rounded-[0.25rem] border-2 border-[var(--border-panel)] bg-[var(--bg-base)] p-3 text-sm">
                  <p className="font-bold">EU Blue Card Salary Threshold Check:</p>
                                    <p className={result.blueCardEligible ? "text-emerald-700" : "text-red-400"}>
                    {result.blueCardEligible
                      ? "Salary qualifies for EU Blue Card (threshold: " + fmt(result.blueCardThreshold) + ")"
                      : "Salary below EU Blue Card threshold (" + fmt(result.blueCardThreshold) + "). Gap: " + fmt(result.blueCardGap ?? 0)}
                  </p>
                </div>
              )}
            </div>
          )}

                    {countryCode === "ae" && (result as any).extra && "gratuity" in (result as any).extra && (
            <div className="mt-4 rounded-[0.25rem] border-2 border-[var(--border-panel)] bg-[var(--bg-base)] p-3 text-sm">
              <p className="font-bold">UAE End of Service Gratuity Estimator</p>
              <p className="mt-1">Years of service: {"yearsOfService" in (result as any).extra ? (result as any).extra.yearsOfService : 0}</p>
              <p>Daily wage: {fmt("dailyWage" in (result as any).extra ? Number((result as any).extra.dailyWage) : 0)}</p>
              <p className="mt-1 font-bold">Estimated gratuity: {fmt("gratuity" in (result as any).extra ? Number((result as any).extra.gratuity) : 0)}</p>
              <p className="mt-1 text-xs text-[var(--text-secondary)]">Gratuity = 21 days/year (first 5 years), 30 days/year (after 5). Capped at 2 years' salary.</p>
            </div>
          )}

          <p className="mt-4 text-xs text-[var(--text-secondary)]">
            Estimate only. Actual deductions depend on your individual tax situation, additional allowances, and the current year contribution ceilings.
          </p>
        </section>
      </main>
    </>
  );
}
