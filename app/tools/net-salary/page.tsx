"use client";

import { useMemo, useState } from "react";
import { SiteHeader } from "@/components/SiteHeader";
import { useLanguageContext } from "@/lib/language-context";
import { getToolCountry, getToolCountries } from "@/lib/tools-data";
import { calculateFrance, calculateSpain, calculateItaly, calculatePortugal, calculateJapan, calculateUAE } from "@/lib/tax-calculations";
import { calculateGermany2026 } from "@/lib/salary-calculators/germany-2026";

const BBG_RENTE = 90600;
const BBG_KV = 62100;

export default function NetSalaryPage() {
  const { targetConfig } = useLanguageContext();
  const countries = getToolCountries(targetConfig.targetCountries.map((c) => c.code));
  const safeCountries = countries.length > 0 ? countries : [getToolCountry("de")!];
  const [countryCode, setCountryCode] = useState(safeCountries[0].code);
  const [gross, setGross] = useState("55000");
  const [isAnnual, setIsAnnual] = useState(true);
  const [taxClass, setTaxClass] = useState("1");
  const [state, setState] = useState("nw");
  const [churchTax, setChurchTax] = useState(false);
  const [healthInsurance, setHealthInsurance] = useState("gkv");
  const [children, setChildren] = useState(false);
  const [age23Plus, setAge23Plus] = useState(true);
  const [zusatzbeitrag, setZusatzbeitrag] = useState("2.5");
  const [pkvPremium, setPkvPremium] = useState("400");
  const [franceCadre, setFranceCadre] = useState(true);
  const [franceChildren, setFranceChildren] = useState(0);
  const [spainPagas, setSpainPagas] = useState(14);
  const [uaeYears, setUaeYears] = useState(3);

  const country = safeCountries.find((c) => c.code === countryCode) ?? safeCountries[0];

  const result = useMemo(() => {
    const grossNum = Math.max(0, Number(gross) || 0);
    const annualGross = isAnnual ? grossNum : grossNum * 12;
    const monthlyGross = annualGross / 12;

    if (countryCode === "fr") {
      const r = calculateFrance(annualGross, franceCadre, franceChildren);
      return { ...r, blueCardEligible: false, blueCardThreshold: 0 };
    }
    if (countryCode === "es") {
      const r = calculateSpain(annualGross, spainPagas);
      return { ...r, blueCardEligible: false, blueCardThreshold: 0 };
    }
    if (countryCode === "it") {
      const r = calculateItaly(annualGross);
      return { ...r, blueCardEligible: false, blueCardThreshold: 0 };
    }
    if (countryCode === "pt") {
      const r = calculatePortugal(annualGross);
      return { ...r, blueCardEligible: false, blueCardThreshold: 0 };
    }
    if (countryCode === "ja") {
      const r = calculateJapan(annualGross);
      return { ...r, blueCardEligible: false, blueCardThreshold: 0 };
    }
    if (countryCode === "ar") {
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
      zusatzbeitrag: Number(zusatzbeitrag) || 2.5,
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
  }, [gross, isAnnual, taxClass, state, churchTax, healthInsurance, children, age23Plus, countryCode, franceCadre, franceChildren, spainPagas, uaeYears, zusatzbeitrag, pkvPremium]);

  const fmt = (v: number) => country.currencySymbol ? country.currencySymbol + Math.round(v).toLocaleString("en-US") : "EUR " + Math.round(v).toLocaleString("en-US");

  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-[1440px] px-4 pb-20 pt-6 sm:px-6 sm:pt-10 lg:px-10">
        <section className="hero-dark relative overflow-hidden rounded-[0.5rem] border-2 border-ink p-5 text-surface shadow-hard sm:p-8 lg:p-12">
          <div className="inline-flex items-center gap-2 rounded-[0.2rem] border border-[var(--brand-border)]/70 px-2.5 py-1 text-[0.66rem] font-bold uppercase tracking-[0.16em] text-[var(--brand-primary)]">
            <span className="h-1.5 w-1.5 bg-[var(--brand-primary)]" aria-hidden="true" />
            Net salary
          </div>
          <h1 className="mt-4 max-w-4xl font-display text-3xl uppercase leading-[0.95] tracking-tight sm:text-5xl">
            {country.name} <span className="text-[var(--brand-primary)]">Net Salary Calculator</span>.
          </h1>
          <p className="mt-4 max-w-2xl text-base leading-relaxed text-surface/80">
            Calculate your real take-home pay with payslip-accurate tax and social insurance deductions.
          </p>
        </section>

        <section className="mt-10 card rounded-[0.5rem] p-5 text-ink sm:p-6">
          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.08em] text-ink-soft">Country</p>
              <select
                value={countryCode}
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
              <label className="text-xs font-bold uppercase tracking-[0.08em] text-ink-soft" htmlFor="gross">
                Gross salary
              </label>
              <input
                id="gross"
                type="number"
                min={0}
                value={gross}
                onChange={(e) => setGross(e.target.value)}
                className="mt-1 min-h-[46px] w-full rounded-[0.25rem] border-2 border-surface/50 bg-transparent px-4 py-3 text-sm font-bold text-ink"
              />
            </div>
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.08em] text-ink-soft">Period</p>
              <div className="mt-1 flex gap-2">
                <button
                  type="button"
                  onClick={() => setIsAnnual(true)}
                  className={"min-h-[46px] flex-1 rounded-[0.25rem] border-2 px-3 py-2 text-sm font-bold " + (isAnnual ? "border-ink bg-ink text-surface" : "border-surface/50 text-ink")}
                >
                  Annual
                </button>
                <button
                  type="button"
                  onClick={() => setIsAnnual(false)}
                  className={"min-h-[46px] flex-1 rounded-[0.25rem] border-2 px-3 py-2 text-sm font-bold " + (!isAnnual ? "border-ink bg-ink text-surface" : "border-surface/50 text-ink")}
                >
                  Monthly
                </button>
              </div>
            </div>
          </div>

          {countryCode === "de" && (
            <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <label className="text-xs font-bold uppercase tracking-[0.08em] text-ink-soft" htmlFor="taxClass">
                  Tax class (Steuerklasse)
                </label>
                <select
                  id="taxClass"
                  value={taxClass}
                  onChange={(e) => setTaxClass(e.target.value)}
                  className="mt-1 min-h-[46px] w-full rounded-[0.25rem] border-2 border-surface/50 bg-transparent px-4 py-3 text-sm font-bold text-ink"
                >
                  {[1, 2, 3, 4, 5, 6].map((c) => (
                    <option key={c} value={String(c)}>Steuerklasse {c}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-xs font-bold uppercase tracking-[0.08em] text-ink-soft" htmlFor="state">
                  Federal state (Bundesland)
                </label>
                <select
                  id="state"
                  value={state}
                  onChange={(e) => setState(e.target.value)}
                  className="mt-1 min-h-[46px] w-full rounded-[0.25rem] border-2 border-surface/50 bg-transparent px-4 py-3 text-sm font-bold text-ink"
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
                <label className="text-xs font-bold uppercase tracking-[0.08em] text-ink-soft" htmlFor="health">
                  Health insurance
                </label>
                <select
                  id="health"
                  value={healthInsurance}
                  onChange={(e) => setHealthInsurance(e.target.value)}
                  className="mt-1 min-h-[46px] w-full rounded-[0.25rem] border-2 border-surface/50 bg-transparent px-4 py-3 text-sm font-bold text-ink"
                >
                  <option value="gkv">Statutory (GKV)</option>
                  <option value="pkv">Private (PKV)</option>
                </select>
              </div>
              <div className="flex flex-col gap-2">
                <label className="inline-flex min-h-[42px] items-center gap-2 rounded-[0.25rem] border-2 border-ink/25 bg-canvas px-3 py-2 text-xs font-bold uppercase tracking-[0.06em] text-ink">
                  <input type="checkbox" checked={churchTax} onChange={(e) => setChurchTax(e.target.checked)} />
                  Church tax (Kirchensteuer)
                </label>
                <label className="inline-flex min-h-[42px] items-center gap-2 rounded-[0.25rem] border-2 border-ink/25 bg-canvas px-3 py-2 text-xs font-bold uppercase tracking-[0.06em] text-ink">
                  <input type="checkbox" checked={children} onChange={(e) => setChildren(e.target.checked)} />
                  Has children
                </label>
                <label className="inline-flex min-h-[42px] items-center gap-2 rounded-[0.25rem] border-2 border-ink/25 bg-canvas px-3 py-2 text-xs font-bold uppercase tracking-[0.06em] text-ink">
                  <input type="checkbox" checked={age23Plus} onChange={(e) => setAge23Plus(e.target.checked)} />
                  Age 23+ (care surcharge)
                </label>
              </div>
            </div>
          )}

          {countryCode === "de" && healthInsurance === "gkv" && (
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <div>
                <label className="text-xs font-bold uppercase tracking-[0.08em] text-ink-soft" htmlFor="zusatz">Zusatzbeitrag (%)</label>
                <input id="zusatz" type="number" step="0.1" min={0} value={zusatzbeitrag} onChange={(e) => setZusatzbeitrag(e.target.value)} className="mt-1 min-h-[46px] w-full rounded-[0.25rem] border-2 border-surface/50 bg-transparent px-4 py-3 text-sm font-bold text-ink" />
              </div>
            </div>
          )}

          {countryCode === "de" && healthInsurance === "pkv" && (
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <div>
                <label className="text-xs font-bold uppercase tracking-[0.08em] text-ink-soft" htmlFor="pkv">PKV monthly premium</label>
                <input id="pkv" type="number" min={0} value={pkvPremium} onChange={(e) => setPkvPremium(e.target.value)} className="mt-1 min-h-[46px] w-full rounded-[0.25rem] border-2 border-surface/50 bg-transparent px-4 py-3 text-sm font-bold text-ink" />
              </div>
            </div>
          )}

          {countryCode === "fr" && (
            <div className="mt-6 grid gap-4 sm:grid-cols-2">
              <div>
                <label className="text-xs font-bold uppercase tracking-[0.08em] text-ink-soft" htmlFor="franceCadre">
                  Employee category
                </label>
                <select
                  id="franceCadre"
                  value={franceCadre ? "cadre" : "non-cadre"}
                  onChange={(e) => setFranceCadre(e.target.value === "cadre")}
                  className="mt-1 min-h-[46px] w-full rounded-[0.25rem] border-2 border-surface/50 bg-transparent px-4 py-3 text-sm font-bold text-ink"
                >
                  <option value="cadre">Cadre (executive)</option>
                  <option value="non-cadre">Non-Cadre</option>
                </select>
              </div>
              <div>
                <label className="text-xs font-bold uppercase tracking-[0.08em] text-ink-soft" htmlFor="franceChildren">
                  Number of children (for tax quotient)
                </label>
                <input
                  id="franceChildren"
                  type="number"
                  min={0}
                  max={6}
                  value={franceChildren}
                  onChange={(e) => setFranceChildren(Number(e.target.value) || 0)}
                  className="mt-1 min-h-[46px] w-full rounded-[0.25rem] border-2 border-surface/50 bg-transparent px-4 py-3 text-sm font-bold text-ink"
                />
              </div>
            </div>
          )}

          {countryCode === "es" && (
            <div className="mt-6 grid gap-4 sm:grid-cols-2">
              <div>
                <label className="text-xs font-bold uppercase tracking-[0.08em] text-ink-soft" htmlFor="spainPagas">
                  Number of pagas (payment months)
                </label>
                <select
                  id="spainPagas"
                  value={spainPagas}
                  onChange={(e) => setSpainPagas(Number(e.target.value))}
                  className="mt-1 min-h-[46px] w-full rounded-[0.25rem] border-2 border-surface/50 bg-transparent px-4 py-3 text-sm font-bold text-ink"
                >
                  <option value={12}>12 pagas</option>
                  <option value={14}>14 pagas (extra in June & December)</option>
                </select>
              </div>
            </div>
          )}

          {countryCode === "ar" && (
            <div className="mt-6 grid gap-4 sm:grid-cols-2">
              <div>
                <label className="text-xs font-bold uppercase tracking-[0.08em] text-ink-soft" htmlFor="uaeYears">
                  Years of service (for gratuity)
                </label>
                <input
                  id="uaeYears"
                  type="number"
                  min={0}
                  max={30}
                  value={uaeYears}
                  onChange={(e) => setUaeYears(Number(e.target.value) || 0)}
                  className="mt-1 min-h-[46px] w-full rounded-[0.25rem] border-2 border-surface/50 bg-transparent px-4 py-3 text-sm font-bold text-ink"
                />
              </div>
            </div>
          )}

          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-[0.25rem] border-2 border-ink bg-surface p-4">
              <p className="text-xs font-bold uppercase tracking-[0.08em] text-ink-soft">Monthly gross (Brutto)</p>
              <p className="mt-1 font-display text-2xl text-ink">{fmt(result.monthlyGross)}</p>
            </div>
            <div className="rounded-[0.25rem] border-2 border-ink bg-surface p-4">
              <p className="text-xs font-bold uppercase tracking-[0.08em] text-ink-soft">Monthly net (Netto)</p>
              <p className="mt-1 font-display text-2xl text-[var(--brand-primary)]">{fmt(result.monthlyNet)}</p>
            </div>
            <div className="rounded-[0.25rem] border-2 border-ink bg-surface p-4">
              <p className="text-xs font-bold uppercase tracking-[0.08em] text-ink-soft">Annual net</p>
              <p className="mt-1 font-display text-2xl text-ink">{fmt(result.annualNet)}</p>
            </div>
            <div className="rounded-[0.25rem] border-2 border-ink bg-ink p-4 text-surface">
              <p className="text-xs font-bold uppercase tracking-[0.08em] text-[var(--brand-primary)]">Effective deduction %</p>
              <p className="mt-1 font-display text-2xl text-[var(--brand-primary)]">{result.effectiveRate.toFixed(1)}%</p>
            </div>
          </div>

          {countryCode !== "ar" && (
            <div className="mt-6">
              <p className="eyebrow">Itemized payslip (employee share)</p>
              <div className="mt-3 overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b-2 border-ink">
                      <th className="py-2 text-left font-bold">Deduction</th>
                      <th className="py-2 text-right font-bold">Monthly</th>
                    </tr>
                  </thead>
                  <tbody>
                    {result.deductions.map((d, i) => (
                      <tr key={i} className="border-b border-ink/20">
                        <td className="py-2">{d.label}</td>
                        <td className="py-2 text-right tabular-nums">{fmt(d.amount)}</td>
                      </tr>
                    ))}
                    <tr className="border-t-2 border-ink font-bold">
                      <td className="py-2">Total deductions</td>
                      <td className="py-2 text-right tabular-nums">
                        {fmt(result.deductions.reduce((s, d) => s + d.amount, 0))}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
              {countryCode === "de" && (
                <div className="mt-4 rounded-[0.25rem] border-2 border-ink bg-canvas p-3 text-sm">
                  <p className="font-bold">EU Blue Card Salary Threshold Check:</p>
                                    <p className={result.blueCardEligible ? "text-emerald-700" : "text-coral-deep"}>
                    {result.blueCardEligible
                      ? "Salary qualifies for EU Blue Card (threshold: " + fmt(result.blueCardThreshold) + ")"
                      : "Salary below EU Blue Card threshold (" + fmt(result.blueCardThreshold) + "). Gap: " + fmt(result.blueCardGap)}
                  </p>
                </div>
              )}
            </div>
          )}

                    {countryCode === "ar" && result.extra && "gratuity" in result.extra && (
            <div className="mt-4 rounded-[0.25rem] border-2 border-ink bg-canvas p-3 text-sm">
              <p className="font-bold">UAE End of Service Gratuity Estimator</p>
              <p className="mt-1">Years of service: {"yearsOfService" in result.extra ? result.extra.yearsOfService : 0}</p>
              <p>Daily wage: {fmt("dailyWage" in result.extra ? Number(result.extra.dailyWage) : 0)}</p>
              <p className="mt-1 font-bold">Estimated gratuity: {fmt("gratuity" in result.extra ? Number(result.extra.gratuity) : 0)}</p>
              <p className="mt-1 text-xs text-ink-soft">Gratuity = 21 days/year (first 5 years), 30 days/year (after 5). Capped at 2 years' salary.</p>
            </div>
          )}

          <p className="mt-4 text-xs text-ink-soft">
            Estimate only. Actual deductions depend on your individual tax situation, additional allowances, and the current year contribution ceilings.
          </p>
        </section>
      </main>
    </>
  );
}
