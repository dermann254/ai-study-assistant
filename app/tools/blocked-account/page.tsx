"use client";

import { useEffect, useMemo, useState } from "react";
import { Plus, X, Printer } from "lucide-react";
import { SiteHeader } from "@/components/SiteHeader";
import { SaveToolButton } from "@/components/SaveToolButton";
import { useLanguageContext } from "@/lib/language-context";
import { getToolCountry, getToolCountries, type RelocationRow } from "@/lib/tools-data";

const VISA_PRESETS: Record<string, { label: string; monthly: number; months: number; note: string }[]> = {
  de: [
    { label: "Student / Language Course Visa", monthly: 992, months: 12, note: "992 EUR/month = 11,904 EUR / 12 months" },
    { label: "Opportunity Card (Chancenkarte) / Job Seeker", monthly: 1027, months: 12, note: "1,027 EUR/month = 12,324 EUR / 12 months" },
    { label: "Ausbildung (Vocational Training)", monthly: 1027, months: 12, note: "Top-up: 1,027 EUR minus monthly stipend" },
    { label: "Work Visa / EU Blue Card", monthly: 0, months: 1, note: "No blocked account required. Focus on first-month relocation costs." },
  ],
  fr: [
    { label: "Student Visa", monthly: 615, months: 12, note: "615 EUR/month minimum" },
    { label: "Job Seeker Visa", monthly: 1426, months: 12, note: "1,426 EUR/month (SMIC level)" },
    { label: "Work Visa", monthly: 0, months: 1, note: "No blocked account. First-month costs focus." },
  ],
  es: [
    { label: "Student Visa", monthly: 600, months: 12, note: "600 EUR/month (IPREM-based)" },
    { label: "Job Seeker Visa", monthly: 1080, months: 12, note: "1,080 EUR/month" },
    { label: "Work Visa", monthly: 0, months: 1, note: "No blocked account. First-month costs focus." },
  ],
  it: [
    { label: "Student Visa", monthly: 467, months: 12, note: "467 EUR/month (minimum subsistence)" },
    { label: "Job Seeker Visa", monthly: 850, months: 12, note: "850 EUR/month" },
    { label: "Work Visa", monthly: 0, months: 1, note: "No blocked account. First-month costs focus." },
  ],
  pt: [
    { label: "Student Visa", monthly: 820, months: 12, note: "820 EUR/month (minimum wage level)" },
    { label: "Job Seeker Visa", monthly: 820, months: 6, note: "820 EUR/month for 6 months" },
    { label: "Work Visa", monthly: 0, months: 1, note: "No blocked account. First-month costs focus." },
  ],
  ja: [
    { label: "Student Visa", monthly: 150000, months: 12, note: "150,000 JPY/month (approx.)" },
    { label: "Job Seeker / Work Visa", monthly: 0, months: 1, note: "No blocked account. First-month costs focus." },
  ],
  ar: [
    { label: "Student Visa", monthly: 3000, months: 12, note: "3,000 AED/month (approx.)" },
    { label: "Work Visa", monthly: 0, months: 1, note: "Employer-sponsored. First-month costs focus." },
  ],
};

const CITY_TIERS: Record<string, { label: string; rent: number; deposit: number }[]> = {
  de: [
    { label: "Student / Affordable City (Leipzig, Dresden)", rent: 450, deposit: 1350 },
    { label: "Mid-Size City (Cologne, Stuttgart)", rent: 650, deposit: 1950 },
    { label: "Major Hub (Munich, Berlin, Frankfurt)", rent: 900, deposit: 2700 },
  ],
  fr: [
    { label: "Affordable City (Lyon, Lille)", rent: 500, deposit: 1500 },
    { label: "Mid-Size City (Toulouse, Nantes)", rent: 650, deposit: 1950 },
    { label: "Major Hub (Paris)", rent: 900, deposit: 2700 },
  ],
  es: [
    { label: "Affordable City (Valencia, Seville)", rent: 450, deposit: 1350 },
    { label: "Mid-Size City (Malaga, Bilbao)", rent: 600, deposit: 1800 },
    { label: "Major Hub (Madrid, Barcelona)", rent: 800, deposit: 2400 },
  ],
  it: [
    { label: "Affordable City (Bologna, Turin)", rent: 450, deposit: 1350 },
    { label: "Mid-Size City (Milan suburbs)", rent: 600, deposit: 1800 },
    { label: "Major Hub (Milan, Rome)", rent: 800, deposit: 2400 },
  ],
  pt: [
    { label: "Affordable City (Porto, Braga)", rent: 400, deposit: 1200 },
    { label: "Mid-Size City (Coimbra)", rent: 500, deposit: 1500 },
    { label: "Major Hub (Lisbon)", rent: 750, deposit: 2250 },
  ],
  ja: [
    { label: "Affordable City (Osaka, Fukuoka)", rent: 50000, deposit: 150000 },
    { label: "Mid-Size City (Nagoya)", rent: 65000, deposit: 195000 },
    { label: "Major Hub (Tokyo)", rent: 90000, deposit: 270000 },
  ],
  ar: [
    { label: "Affordable Area (Sharjah)", rent: 2500, deposit: 5000 },
    { label: "Mid-Size (Dubai outskirts)", rent: 4000, deposit: 8000 },
    { label: "Major Hub (Dubai center)", rent: 6000, deposit: 12000 },
  ],
};

const FALLBACK_RATES: Record<string, number> = {
  KES: 160, USD: 1.08, GBP: 0.86, INR: 90, NGN: 1650, AED: 3.97, BRL: 5.4, MAD: 10.8, EUR: 1,
};

const HOME_CURRENCIES = ["KES", "USD", "GBP", "INR", "NGN", "AED", "BRL", "MAD", "EUR"];

export default function BlockedAccountPage() {
  const { targetConfig } = useLanguageContext();
  const countries = getToolCountries(targetConfig.targetCountries.map((c) => c.code));
  const safeCountries = countries.length > 0 ? countries : [getToolCountry("de")!];
  const [countryCode, setCountryCode] = useState(safeCountries[0].code);
  const [visaType, setVisaType] = useState(0);
  const [cityTier, setCityTier] = useState(0);
  const [months, setMonths] = useState("12");
  const [monthly, setMonthly] = useState("992");
  const [rows, setRows] = useState<RelocationRow[]>([]);
  const [homeCurrency, setHomeCurrency] = useState("KES");
  const [fxBuffer, setFxBuffer] = useState(false);
  const [currentSavings, setCurrentSavings] = useState("");
  const [ausbildungStipend, setAusbildungStipend] = useState("");

  const country = safeCountries.find((c) => c.code === countryCode) ?? safeCountries[0];
  const visaPresets = VISA_PRESETS[countryCode] ?? VISA_PRESETS.de;
  const cityTiers = CITY_TIERS[countryCode] ?? CITY_TIERS.de;
  const selectedVisa = visaPresets[visaType] ?? visaPresets[0];
  const selectedCity = cityTiers[cityTier] ?? cityTiers[0];

  useEffect(() => {
    if (!safeCountries.some((c) => c.code === countryCode)) setCountryCode(safeCountries[0].code);
  }, [countries, countryCode]);

  useEffect(() => {
    const presets = VISA_PRESETS[countryCode] ?? VISA_PRESETS.de;
    const tiers = CITY_TIERS[countryCode] ?? CITY_TIERS.de;
    setVisaType(0);
    setCityTier(0);
    setMonths(String(presets[0].months));
    setMonthly(String(presets[0].monthly));
    const baseRows: RelocationRow[] = [
      { id: "flight", label: "One-way flight ticket", amount: countryCode === "ja" ? 120000 : 750 },
      { id: "semester", label: "Semester fee / enrollment", amount: countryCode === "de" ? 300 : 200 },
      { id: "setup", label: "Blocked account setup fee (Expatrio/Fintiba)", amount: countryCode === "de" ? 89 : 0 },
      { id: "deposit", label: "Rent deposit (Kaution)", amount: tiers[0].deposit },
      { id: "rent", label: "First month rent", amount: tiers[0].rent },
      { id: "groceries", label: "Groceries (first month)", amount: countryCode === "ja" ? 40000 : 300 },
      { id: "sim", label: "SIM / Internet", amount: countryCode === "ja" ? 5000 : 30 },
      { id: "insurance", label: "Health insurance (first month)", amount: countryCode === "de" ? 120 : 100 },
      { id: "permit", label: "Residence permit fee (Aufenthaltstitel)", amount: countryCode === "de" ? 100 : 80 },
    ];
    setRows(baseRows);
  }, [countryCode]);

  useEffect(() => {
    setMonths(String(selectedVisa.months));
    if (countryCode === "de" && visaType === 2) {
      // Ausbildung top-up
      const stipend = Number(ausbildungStipend) || 0;
      const topup = Math.max(0, 1027 - stipend);
      setMonthly(String(topup));
    } else {
      setMonthly(String(selectedVisa.monthly));
    }
  }, [visaType, selectedVisa, countryCode]);

  // Recalculate Ausbildung top-up when stipend changes (without re-triggering the main effect)
  useEffect(() => {
    if (countryCode === "de" && visaType === 2) {
      const stipend = Number(ausbildungStipend) || 0;
      const topup = Math.max(0, 1027 - stipend);
      setMonthly(String(topup));
    }
  }, [ausbildungStipend, countryCode, visaType]);

  useEffect(() => {
    // Update deposit and rent when city tier changes
    setRows((prev) =>
      prev.map((row) => {
        if (row.id === "deposit") return { ...row, amount: selectedCity.deposit };
        if (row.id === "rent") return { ...row, amount: selectedCity.rent };
        return row;
      })
    );
  }, [cityTier, selectedCity]);

  const monthCount = Math.max(1, Number(months) || selectedVisa.months);
  const monthlyAmount = Math.max(0, Number(monthly) || 0);
  const proofTotal = monthlyAmount * monthCount;
  const budgetTotal = useMemo(() => rows.reduce((sum, row) => sum + Math.max(0, Number(row.amount) || 0), 0), [rows]);
  const combined = proofTotal + budgetTotal;

  const rate = FALLBACK_RATES[homeCurrency] ?? 1;
  const homeAmount = combined * rate * (fxBuffer ? 1.02 : 1);
  const fmt = (value: number) => `${country.currencySymbol}${Math.round(value).toLocaleString("en-US")}`;

  const savingsNum = Math.max(0, Number(currentSavings) || 0);
  const readiness = combined > 0 ? Math.min(100, Math.round((savingsNum / combined) * 100)) : 0;
  const remaining = Math.max(0, combined - savingsNum);

  function updateRow(index: number, patch: Partial<RelocationRow>) {
    setRows((prev) => prev.map((row, i) => (i === index ? { ...row, ...patch } : row)));
  }

  function addRow() {
    setRows((prev) => [...prev, { id: `custom-${Date.now()}`, label: "Custom expense", amount: 0 }]);
  }

  function handleSave() {
    const data = {
      countryCode,
      visaType: selectedVisa.label,
      cityTier: selectedCity.label,
      targetTotal: combined,
      currentSavings: savingsNum,
      currency: country.currencySymbol,
      updatedAt: new Date().toISOString(),
    };
    try {
      localStorage.setItem("relocation-budget", JSON.stringify(data));
    } catch {
      // ignore
    }
  }

  useEffect(() => {
    const timer = setTimeout(() => {
      handleSave();
    }, 500);
    return () => clearTimeout(timer);
  }, [combined, savingsNum, countryCode, visaType, cityTier]);

  return (
    <>
      <style>{`@media print { body * { visibility: hidden; } #sponsor-print, #sponsor-print * { visibility: visible; } #sponsor-print { position: absolute; left: 0; top: 0; width: 100%; padding: 24px; } .print\\:hidden { display: none !important; } }`}</style>
      <SiteHeader />
      <main className="mx-auto w-full max-w-[1440px] px-4 pb-24 pt-6 sm:px-6 sm:pt-10 lg:px-10">
        <section className="hero-dark relative overflow-hidden rounded-[0.5rem] border-2 border-[var(--border-panel)] p-5 text-[var(--text-primary)] shadow-hard sm:p-8 lg:p-12">
          <div className="inline-flex items-center gap-2 rounded-[0.2rem] border border-[var(--brand-border)]/70 px-2.5 py-1 text-[0.66rem] font-bold uppercase tracking-[0.16em] text-[var(--accent-text)]">
            <span className="h-1.5 w-1.5 bg-[var(--brand-primary)]" aria-hidden="true" />
            Proof of funds &amp; budget · {targetConfig.flag} {targetConfig.name} · {targetConfig.currency}
          </div>
          <h1 className="mt-4 max-w-4xl font-display text-3xl uppercase leading-[0.95] tracking-tight sm:text-5xl">
            {country.name} <span className="text-[var(--accent-text)]">Visa &amp; Relocation Planner</span>.
          </h1>
          <p className="mt-4 max-w-2xl text-base leading-relaxed text-[var(--text-secondary)]">
            Estimate the money you must show for a visa, add first-month relocation costs, and track your savings progress.
          </p>
        </section>

        <section className="mt-10 card rounded-[0.5rem] p-5 text-[var(--text-primary)] sm:p-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.08em] text-[var(--text-secondary)]">Destination country</p>
              <select
                value={country.code}
                onChange={(e) => setCountryCode(e.target.value)}
                className="mt-1 min-h-[46px] w-full rounded-[0.25rem] border-2 border-white/50 bg-transparent px-4 py-3 text-sm font-bold text-[var(--text-primary)]"
              >
                {countries.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.flag} {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.08em] text-[var(--text-secondary)]">Visa category</p>
              <select
                value={visaType}
                onChange={(e) => setVisaType(Number(e.target.value))}
                className="mt-1 min-h-[46px] w-full rounded-[0.25rem] border-2 border-white/50 bg-transparent px-4 py-3 text-sm font-bold text-[var(--text-primary)]"
              >
                {visaPresets.map((v, i) => (
                  <option key={i} value={i}>{v.label}</option>
                ))}
              </select>
              <p className="mt-1 text-xs text-[var(--text-secondary)]">{selectedVisa.note}</p>
            </div>
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.08em] text-[var(--text-secondary)]">City tier</p>
              <select
                value={cityTier}
                onChange={(e) => setCityTier(Number(e.target.value))}
                className="mt-1 min-h-[46px] w-full rounded-[0.25rem] border-2 border-white/50 bg-transparent px-4 py-3 text-sm font-bold text-[var(--text-primary)]"
              >
                {cityTiers.map((c, i) => (
                  <option key={i} value={i}>{c.label}</option>
                ))}
              </select>
            </div>
            {visaType === 2 && countryCode === "de" && (
              <div>
                <label className="text-xs font-bold uppercase tracking-[0.08em] text-[var(--text-secondary)]" htmlFor="stipend">
                  Monthly Ausbildung stipend (EUR)
                </label>
                <input
                  id="stipend"
                  type="number"
                  min={0}
                  value={ausbildungStipend}
                  onChange={(e) => setAusbildungStipend(e.target.value)}
                  className="mt-1 min-h-[46px] w-full rounded-[0.25rem] border-2 border-white/50 bg-transparent px-4 py-3 text-sm font-bold text-[var(--text-primary)]"
                />
              </div>
            )}
          </div>

          <div className="mt-6 grid gap-4 sm:grid-cols-4">
            <div>
              <label className="text-xs font-bold uppercase tracking-[0.08em] text-[var(--text-secondary)]" htmlFor="monthly">
                Monthly proof ({country.currency})
              </label>
              <input
                id="monthly"
                type="number"
                min={0}
                value={monthly}
                onChange={(e) => setMonthly(e.target.value)}
                className="mt-1 min-h-[46px] w-full rounded-[0.25rem] border-2 border-white/50 bg-transparent px-4 py-3 text-sm font-bold text-[var(--text-primary)]"
              />
            </div>
            <div>
              <label className="text-xs font-bold uppercase tracking-[0.08em] text-[var(--text-secondary)]" htmlFor="months">
                Months to cover
              </label>
              <input
                id="months"
                type="number"
                min={1}
                max={60}
                value={months}
                onChange={(e) => setMonths(e.target.value)}
                className="mt-1 min-h-[46px] w-full rounded-[0.25rem] border-2 border-white/50 bg-transparent px-4 py-3 text-sm font-bold text-[var(--text-primary)]"
              />
            </div>
            <div className="flex items-end">
              <div className="w-full rounded-[0.25rem] border-2 border-[var(--border-panel)] bg-[var(--bg-base)] p-3">
                <p className="text-xs font-bold uppercase tracking-[0.08em] text-[var(--text-secondary)]">Proof of funds total</p>
                <p className="mt-1 text-2xl font-bold text-[var(--text-primary)]">{fmt(proofTotal)}</p>
                <p className="mt-1 text-xs text-[var(--text-secondary)]">
                  {fmt(monthlyAmount)} × {monthCount} months
                </p>
              </div>
            </div>
          </div>
        </section>

        <section className="mt-6 card rounded-[0.5rem] p-5 text-[var(--text-primary)] sm:p-6" aria-label="First-month relocation budget">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="eyebrow">First-month relocation budget</p>
              <p className="mt-1 text-xs text-[var(--text-secondary)]">Edit any value to fit your case.</p>
            </div>
            <button type="button" onClick={addRow} className="btn btn-secondary btn-sm min-h-[42px]">
              <Plus className="h-4 w-4" aria-hidden="true" /> Add row
            </button>
          </div>

          <div className="mt-4 space-y-3">
            {rows.map((row, index) => (
              <div key={row.id} className="grid gap-2 sm:grid-cols-[1fr_140px_44px]">
                <label className="sr-only" htmlFor={`budget-label-${row.id}`}>Expense label</label>
                <input
                  id={`budget-label-${row.id}`}
                  value={row.label}
                  onChange={(e) => updateRow(index, { label: e.target.value })}
                  className="min-h-[42px] w-full rounded-[0.2rem] border-2 border-white/30 bg-[var(--bg-panel)] px-3 py-2 text-sm font-bold text-[var(--text-primary)]"
                />
                <div className="flex items-center gap-1">
                  <span className="text-xs font-bold text-[var(--text-secondary)]">{country.currencySymbol}</span>
                  <label className="sr-only" htmlFor={`budget-amount-${row.id}`}>{row.label} amount</label>
                  <input
                    id={`budget-amount-${row.id}`}
                    type="number"
                    min={0}
                    value={row.amount}
                    onChange={(e) => updateRow(index, { amount: Number(e.target.value) || 0 })}
                    className="min-h-[42px] w-full rounded-[0.2rem] border-2 border-white/30 bg-[var(--bg-panel)] px-3 py-2 text-right text-sm font-bold tabular-nums text-[var(--text-primary)]"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => setRows((prev) => prev.filter((_, i) => i !== index))}
                  aria-label={`Remove ${row.label}`}
                  className="inline-flex min-h-[42px] min-w-[42px] items-center justify-center rounded-[0.2rem] border-2 border-white/30 bg-[var(--bg-panel)] text-[var(--text-secondary)] hover:border-red-500 hover:text-red-400"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            ))}
          </div>

          <div className="mt-5 grid gap-3 sm:grid-cols-3">
            <div className="rounded-[0.25rem] border-2 border-[var(--border-panel)] bg-[var(--bg-panel)] backdrop-blur-lg p-4">
              <p className="text-xs font-bold uppercase tracking-[0.08em] text-[var(--text-secondary)]">Proof of funds</p>
              <p className="mt-1 font-display text-2xl text-[var(--text-primary)]">{fmt(proofTotal)}</p>
            </div>
            <div className="rounded-[0.25rem] border-2 border-[var(--border-panel)] bg-[var(--bg-panel)] backdrop-blur-lg p-4">
              <p className="text-xs font-bold uppercase tracking-[0.08em] text-[var(--text-secondary)]">First-month budget</p>
              <p className="mt-1 font-display text-2xl text-[var(--text-primary)]">{fmt(budgetTotal)}</p>
            </div>
            <div className="rounded-[0.25rem] border-2 border-[var(--border-panel)] bg-[var(--bg-base)] p-4 text-[var(--text-secondary)]">
              <p className="text-xs font-bold uppercase tracking-[0.08em] text-[var(--accent-text)]">Total money to prepare</p>
              <p className="mt-1 font-display text-2xl text-[var(--accent-text)]">{fmt(combined)}</p>
            </div>
          </div>
        </section>

        {/* Home currency converter */}
        <section className="mt-6 card rounded-[0.5rem] p-5 text-[var(--text-primary)] sm:p-6">
          <p className="eyebrow">Home currency converter</p>
          <div className="mt-4 grid gap-4 sm:grid-cols-3">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.08em] text-[var(--text-secondary)]">Home currency</p>
              <select
                value={homeCurrency}
                onChange={(e) => setHomeCurrency(e.target.value)}
                className="mt-1 min-h-[46px] w-full rounded-[0.25rem] border-2 border-white/50 bg-transparent px-4 py-3 text-sm font-bold text-[var(--text-primary)]"
              >
                {HOME_CURRENCIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
            <div className="flex items-end">
              <label className="inline-flex min-h-[42px] items-center gap-2 rounded-[0.25rem] border-2 border-white/25 bg-[var(--bg-base)] px-3 py-2 text-xs font-bold uppercase tracking-[0.06em] text-[var(--text-primary)]">
                <input type="checkbox" checked={fxBuffer} onChange={(e) => setFxBuffer(e.target.checked)} />
                Add 2% FX buffer
              </label>
            </div>
            <div className="flex items-end">
              <div className="w-full rounded-[0.25rem] border-2 border-[var(--border-panel)] bg-[var(--bg-base)] p-3">
                <p className="text-xs font-bold uppercase tracking-[0.08em] text-[var(--text-secondary)]">Amount in {homeCurrency}</p>
                <p className="mt-1 text-2xl font-bold text-[var(--text-primary)]">{homeCurrency} {Math.round(homeAmount).toLocaleString("en-US")}</p>
              </div>
            </div>
          </div>
        </section>

        {/* Savings progress bar */}
        <section className="mt-6 card rounded-[0.5rem] p-5 text-[var(--text-primary)] sm:p-6">
          <p className="eyebrow">Funding readiness</p>
          <div className="mt-4">
            <label className="text-xs font-bold uppercase tracking-[0.08em] text-[var(--text-secondary)]" htmlFor="savings">
              My current savings ({country.currency})
            </label>
            <input
              id="savings"
              type="number"
              min={0}
              value={currentSavings}
              onChange={(e) => setCurrentSavings(e.target.value)}
              className="mt-1 min-h-[46px] w-full rounded-[0.25rem] border-2 border-white/50 bg-transparent px-4 py-3 text-sm font-bold text-[var(--text-primary)]"
            />
          </div>
          <div className="mt-4">
            <div className="h-3 w-full rounded-full border-2 border-white/30 bg-white/10">
              <div
                className="h-full rounded-full border-2 border-[var(--brand-border)] bg-[var(--brand-primary)] transition-all duration-300"
                style={{ width: `${readiness}%` }}
              />
            </div>
            <p className="mt-2 text-sm text-[var(--text-secondary)]">
              {readiness}% Ready · {fmt(remaining)} remaining before visa appointment
            </p>
          </div>
        </section>

        {/* Sponsor PDF export */}
        <section id="sponsor-print" className="mt-6 card rounded-[0.5rem] p-5 text-[var(--text-primary)] sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="eyebrow">Sponsor budget summary</p>
            <button
              type="button"
              onClick={() => window.print()}
              className="btn btn-secondary min-h-[42px]"
            >
              <Printer className="h-4 w-4" aria-hidden="true" /> EXPORT SPONSOR BUDGET (PDF)
            </button>
          </div>
          <div className="mt-4 space-y-2 text-sm">
            <p><strong>Country:</strong> {country.name} ({country.code.toUpperCase()})</p>
            <p><strong>Visa type:</strong> {selectedVisa.label}</p>
            <p><strong>City tier:</strong> {selectedCity.label}</p>
            <p><strong>Proof of funds:</strong> {fmt(proofTotal)} ({fmt(monthlyAmount)} × {monthCount} months)</p>
            <p><strong>First-month budget:</strong> {fmt(budgetTotal)}</p>
            <p><strong>Total to prepare:</strong> {fmt(combined)}</p>
            <p><strong>Home currency equivalent:</strong> {homeCurrency} {Math.round(homeAmount).toLocaleString("en-US")}</p>
            <p><strong>Current savings:</strong> {fmt(savingsNum)} ({readiness}% ready)</p>
          </div>
        </section>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-[var(--text-secondary)]">Estimate only. Check the official embassy, consulate or immigration page before you apply.</p>
          <SaveToolButton
            storageKey={`budget-${country.code}`}
            data={{ country: country.code, monthly: monthlyAmount, months: monthCount, rows, proofTotal, budgetTotal, combined, currentSavings: savingsNum }}
          />
        </div>
      </main>
    </>
  );
}
