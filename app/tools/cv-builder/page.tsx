"use client";



import { useEffect, useMemo, useRef, useState } from "react";

import { SiteHeader } from "@/components/SiteHeader";

import { SaveToolButton } from "@/components/SaveToolButton";
import CvPreview from "@/components/CvPreview";

import { useLanguageContext } from "@/lib/language-context";

import { getToolCountry, getToolCountries } from "@/lib/tools-data";



function findGaps(experience: string): { message: string; gaps: string[]; ranges: number } {

  const ranges: Array<{ start: number; end: number }> = [];

  const regex = /(\d{4})\s*(?:-|–|—|to|bis|à|a)\s*(\d{4}|present|now|heute|aujourd'hui|actualidad|atual)/gi;

  let match: RegExpExecArray | null;

  while ((match = regex.exec(experience)) !== null) {

    const start = Number(match[1]);

    const endRaw = match[2].toLowerCase();

    const end = /^\d{4}$/.test(endRaw) ? Number(endRaw) : new Date().getFullYear();

    if (end >= start) ranges.push({ start, end });

  }

  ranges.sort((a, b) => a.start - b.start);

  if (ranges.length < 2) {

    return { message: "Add year ranges (e.g. 2020–2022) to each role to check for gaps.", gaps: [], ranges: ranges.length };

  }

  const gaps: string[] = [];

  for (let i = 1; i < ranges.length; i += 1) {

    const prev = ranges[i - 1];

    const next = ranges[i];

    if (next.start - prev.end > 1) {

      gaps.push(`${prev.end}–${next.start} (${next.start - prev.end - 1} year${next.start - prev.end - 1 === 1 ? "" : "s"})`);

    }

  }

  return {

    message: gaps.length > 0 ? `Possible gap detected: ${gaps.join(", ")}. Explain it in Career breaks.` : "No gaps found between your listed year ranges.",

    gaps,

    ranges: ranges.length,

  };

}



export default function CvBuilderPage() {

  const { targetConfig } = useLanguageContext();

  const countries = getToolCountries(targetConfig.targetCountries.map((c) => c.code));

  const safeCountries = countries.length > 0 ? countries : [getToolCountry("de")!];

  const [countryCode, setCountryCode] = useState(safeCountries[0].code);

  const [fullName, setFullName] = useState("");

  const [furigana, setFurigana] = useState("");

  const [email, setEmail] = useState("");

  const [phone, setPhone] = useState("");

  const [city, setCity] = useState("");

  const [nationality, setNationality] = useState("");

  const [visaStatus, setVisaStatus] = useState("");

  const [noticePeriod, setNoticePeriod] = useState("");

  const [commute, setCommute] = useState("");

  const [summary, setSummary] = useState("");

  const [experience, setExperience] = useState("");

  const [education, setEducation] = useState("");



  interface ExperienceEntry {

    id: string;

    jobTitle: string;

    company: string;

    startDate: string;

    endDate: string;

    achievements: string;

    polishing: boolean;

  }

  interface EducationEntry {

    id: string;

    degree: string;

    institution: string;

    startDate: string;

    endDate: string;

    details: string;

  }

  const [experienceEntries, setExperienceEntries] = useState<ExperienceEntry[]>([]);

  const [educationEntries, setEducationEntries] = useState<EducationEntry[]>([]);



  // Derive experience string from structured entries

  useEffect(() => {

    const text = experienceEntries

      .map((e) => {

        const header = [e.jobTitle, e.company].filter(Boolean).join(" at ");

        const dates = [e.startDate, e.endDate].filter(Boolean).join(" – ");

        const lines = [header, dates ? `(${dates})` : "", e.achievements].filter(Boolean);

        return lines.join("\n");

      })

      .join("\n\n");

    setExperience(text);

  }, [experienceEntries]);



  // Derive education string from structured entries

  useEffect(() => {

    const text = educationEntries

      .map((e) => {

        const header = [e.degree, e.institution].filter(Boolean).join(", ");

        const dates = [e.startDate, e.endDate].filter(Boolean).join(" – ");

        const lines = [header, dates ? `(${dates})` : "", e.details].filter(Boolean);

        return lines.join("\n");

      })

      .join("\n\n");

    setEducation(text);

  }, [educationEntries]);

  const [skills, setSkills] = useState("");

  const [languages, setLanguages] = useState("");

  const [gapNote, setGapNote] = useState("");

  const [includePhoto, setIncludePhoto] = useState(true);

  const [photo, setPhoto] = useState<string | null>(null);

  const [aiFeedback, setAiFeedback] = useState("");

  const [checking, setChecking] = useState(false);

  const [translating, setTranslating] = useState(false);

  const [autoTranslate, setAutoTranslate] = useState(false);

  const [translatedData, setTranslatedData] = useState<Record<string, unknown> | null>(null);

  const fileRef = useRef<HTMLInputElement>(null);



  useEffect(() => {

    if (!safeCountries.some((c) => c.code === countryCode)) setCountryCode(safeCountries[0].code);

  }, [countries, countryCode]);



  const country = safeCountries.find((c) => c.code === countryCode) ?? safeCountries[0];



  useEffect(() => {

    setIncludePhoto(country.cv.showPhoto);

  }, [country]);



  const gapCheck = useMemo(() => findGaps(experience), [experience]);



  function formatDateMMYYYY(dateStr: string): string {

    const trimmed = dateStr.trim();

    if (!trimmed) return "";

    // Already in MM/YYYY or MM-YYYY format

    if (/^\d{1,2}[\/\-]\d{4}$/.test(trimmed)) return trimmed.replace("-", "/");

    // Just a year

    if (/^\d{4}$/.test(trimmed)) return `01/${trimmed}`;

    // Present/now

    if (/^(present|now|heute|aktuell)$/i.test(trimmed)) return trimmed;

    return trimmed;

  }

  const today = useMemo(

    () => new Date().toLocaleDateString("en-GB", { day: "2-digit", month: "2-digit", year: "numeric" }),

    [],

  );

  const languageBadges = useMemo(

    () => languages.split(/[\n,;]+/).map((item) => item.trim()).filter(Boolean),

    [languages],

  );



  function addExperience() {

    setExperienceEntries((prev) => [

      ...prev,

      { id: crypto.randomUUID(), jobTitle: "", company: "", startDate: "", endDate: "", achievements: "", polishing: false },

    ]);

  }



  function removeExperience(id: string) {

    setExperienceEntries((prev) => prev.filter((e) => e.id !== id));

  }



  function updateExperience(id: string, field: keyof ExperienceEntry, value: string | boolean) {

    setExperienceEntries((prev) =>

      prev.map((e) => (e.id === id ? { ...e, [field]: value } : e)),

    );

  }



  async function polishBullets(id: string) {

    const entry = experienceEntries.find((e) => e.id === id);

    if (!entry || !entry.achievements.trim()) return;

    updateExperience(id, "polishing", true);

    try {

      const res = await fetch("/api/tools/cv-polish", {

        method: "POST",

        headers: { "Content-Type": "application/json" },

        body: JSON.stringify({ achievements: entry.achievements, jobTitle: entry.jobTitle }),

      });

      const json = await res.json();

      if (res.ok && json?.bullets) {

        updateExperience(id, "achievements", json.bullets);

      }

    } catch {

      // silently fail

    } finally {

      updateExperience(id, "polishing", false);

    }

  }



  function addEducation() {

    setEducationEntries((prev) => [

      ...prev,

      { id: crypto.randomUUID(), degree: "", institution: "", startDate: "", endDate: "", details: "" },

    ]);

  }



  function removeEducation(id: string) {

    setEducationEntries((prev) => prev.filter((e) => e.id !== id));

  }



  function updateEducation(id: string, field: keyof EducationEntry, value: string) {

    setEducationEntries((prev) =>

      prev.map((e) => (e.id === id ? { ...e, [field]: value } : e)),

    );

  }



  function onPhotoChange(file: File | null) {

    if (!file) {

      setPhoto(null);

      return;

    }

    const reader = new FileReader();

    reader.onload = () => {

      if (typeof reader.result === "string") setPhoto(reader.result);

    };

    reader.readAsDataURL(file);

  }



  async function runAiCheck() {

    setChecking(true);

    setAiFeedback("");

    const details = [

      `Name: ${fullName}`,

      furigana ? `Furigana: ${furigana}` : "",

      `City: ${city}`,

      nationality ? `Nationality: ${nationality}` : "",

      visaStatus ? `Visa status: ${visaStatus}` : "",

      noticePeriod ? `Notice period: ${noticePeriod}` : "",

      commute ? `Commuting: ${commute}` : "",

      `Summary / self-PR: ${summary}`,

      `Experience: ${experience}`,

      `Education: ${education}`,

      `Skills: ${skills}`,

      `Languages: ${languages}`,

      gapNote ? `Career breaks: ${gapNote}` : "",

    ].filter(Boolean).join("\n");

    try {

      const res = await fetch("/api/tools/cv-check", {

        method: "POST",

        headers: { "Content-Type": "application/json" },

        body: JSON.stringify({

          cvText: details,

          standard: country.cv.standard,

          style: country.cv.style,

          rules: country.cv.aiRules,

          targetLanguage: `${targetConfig.name} (${country.name})`,

        }),

      });

      const json = await res.json();

      if (!res.ok) throw new Error(json?.error?.message ?? "Check failed.");

      const feedback = typeof json?.feedback === "string" ? json.feedback.trim() : "";

      if (!feedback) throw new Error("The AI check returned no tips. Try again.");

      setAiFeedback(feedback);

    } catch (error) {

      setAiFeedback(

        `${error instanceof Error ? error.message : "AI check is unavailable."}\nLocal convention check (${country.cv.standard}):\n${country.cv.aiRules.map((rule) => `• ${rule}`).join("\n")}`,

      );

    } finally {

      setChecking(false);

    }

  }



  async function runAutoTranslate() {

    setTranslating(true);

    setTranslatedData(null);

    const cvData = {

      fullName,

      furigana,

      email,

      phone,

      city,

      nationality,

      visaStatus,

      noticePeriod,

      commute,

      summary,

      experience,

      education,

      skills,

      languages,

      gapNote,

    };

    try {

      const res = await fetch("/api/tools/cv-translate", {

        method: "POST",

        headers: { "Content-Type": "application/json" },

        body: JSON.stringify({

          cvData,

          countryCode: country.code,

          targetLanguage: `${targetConfig.name} (${country.name})`,

        }),

      });

      const json = await res.json();

      if (!res.ok) throw new Error(json?.error?.message ?? "Translation failed.");

      if (json?.translated) {

        setTranslatedData(json.translated);

        setAutoTranslate(true);

      }

    } catch (error) {

      setAiFeedback(

        `${error instanceof Error ? error.message : "Translation is unavailable."}\nLocal convention check (${country.cv.standard}):\n${country.cv.aiRules.map((rule) => `• ${rule}`).join("\n")}`,

      );

    } finally {

      setTranslating(false);

    }

  }



  const isJapanese = country.cv.style === "japanese";

  const isGulf = country.cv.style === "gulf";

  



  // Use translated data when autoTranslate is enabled

  const displaySummary = autoTranslate && translatedData?.summary ? String(translatedData.summary) : summary;

  const displayExperience = autoTranslate && translatedData?.experience ? String(translatedData.experience) : experience;

  const displayEducation = autoTranslate && translatedData?.education ? String(translatedData.education) : education;

  const displaySkills = autoTranslate && translatedData?.skills ? String(translatedData.skills) : skills;

  const displayLanguages = autoTranslate && translatedData?.languages ? String(translatedData.languages) : languages;

  const displayGapNote = autoTranslate && translatedData?.gapNote ? String(translatedData.gapNote) : gapNote;

  const displayHeaders = autoTranslate && translatedData?.headers ? (translatedData.headers as Record<string, string>) : null;



  return (

    <>

      <style>{`@page { size: A4; margin: 15mm; } @media print { body * { visibility: hidden !important; } #cv-print, #cv-print * { visibility: visible !important; } #cv-print { position: absolute; left: 0; top: 0; width: 100%; padding: 0; margin: 0; } header, nav, .site-header, [role="navigation"] { display: none !important; } input, textarea, button, select, label { display: none !important; } }`}</style>

      <SiteHeader />

      <main className="mx-auto w-full max-w-[1440px] px-4 pb-24 pt-6 sm:px-6 sm:pt-10 lg:px-10 print:hidden">

        <section className="hero-dark relative overflow-hidden rounded-[0.5rem] border-2 border-[var(--border-panel)] p-5 text-[var(--text-secondary)] shadow-hard sm:p-8 lg:p-12">

          <div className="inline-flex items-center gap-2 rounded-[0.2rem] border border-[var(--brand-border)]/70 px-2.5 py-1 text-[0.66rem] font-bold uppercase tracking-[0.16em] text-[var(--accent-text)]">

            <span className="h-1.5 w-1.5 bg-[var(--brand-primary)]" aria-hidden="true" />

            CV builder · {targetConfig.flag} {targetConfig.name} · {targetConfig.currency}

          </div>

          <h1 className="mt-4 max-w-4xl font-display text-3xl uppercase leading-[0.95] tracking-tight sm:text-5xl">

            Build your <span className="text-[var(--accent-text)]">{country.name} CV</span>.

          </h1>

          <p className="mt-4 max-w-2xl text-base leading-relaxed text-white/60">

            Fill in the form and preview a {country.cv.label}. The template and AI convention check adapt to the {country.cv.style === "japanese" ? "Japanese" : isGulf ? "Gulf ATS" : "European"} standard.

          </p>

        </section>



        <section className="mt-10 card rounded-[0.5rem] p-5 text-[var(--text-primary)] sm:p-6">

          <div className="grid gap-4 lg:grid-cols-2">

            <label className="text-xs font-bold uppercase tracking-[0.08em] text-[var(--text-secondary)]">

              Country / CV standard

              <select

                value={country.code}

                onChange={(e) => setCountryCode(e.target.value)}

                className="mt-1 min-h-[46px] w-full rounded-[0.25rem] border-2 border-white/50 bg-transparent px-4 py-3 text-sm font-bold text-[var(--text-primary)]"

              >

                {countries.map((c) => (

                  <option key={c.code} value={c.code}>

                    {c.flag} {c.name} — {c.cv.standard}

                  </option>

                ))}

              </select>

            </label>

            <div className="rounded-[0.25rem] border-2 border-[var(--border-panel)] bg-[var(--bg-base)] p-3 text-xs text-[var(--text-secondary)]">

              <p className="font-bold uppercase tracking-[0.08em] text-[var(--text-primary)]">Convention checklist</p>

              <ul className="mt-2 list-disc space-y-1 pl-4">

                {country.cv.notes.map((note) => (

                  <li key={note}>{note}</li>

                ))}

              </ul>

            </div>

          </div>



          <div className="mt-6 grid gap-4 sm:grid-cols-2">

            {[

              { label: "Full name", value: fullName, set: setFullName, show: true, id: "cv-name" },

              { label: "Furigana / name reading (ふりがな)", value: furigana, set: setFurigana, show: isJapanese, id: "cv-furigana" },

              { label: "Email", value: email, set: setEmail, show: true, id: "cv-email" },

              { label: "Phone", value: phone, set: setPhone, show: true, id: "cv-phone" },

              { label: "City", value: city, set: setCity, show: true, id: "cv-city" },

              { label: "Nationality", value: nationality, set: setNationality, show: isGulf, id: "cv-nationality" },

              { label: "Visa / work status", value: visaStatus, set: setVisaStatus, show: isJapanese || isGulf, id: "cv-visa" },

              { label: "Notice period", value: noticePeriod, set: setNoticePeriod, show: isGulf, id: "cv-notice" },

              { label: "Commuting time / nearest station", value: commute, set: setCommute, show: isJapanese, id: "cv-commute" },

            ]

              .filter((field) => field.show)

              .map((field) => (

                <label key={field.id} htmlFor={field.id} className="text-xs font-bold uppercase tracking-[0.08em] text-[var(--text-secondary)]">

                  {field.label}

                  <input

                    id={field.id}

                    value={field.value}

                    onChange={(e) => field.set(e.target.value)}

                    className="mt-1 min-h-[46px] w-full rounded-[0.25rem] border-2 border-white/50 bg-transparent px-4 py-3 text-sm font-bold text-[var(--text-primary)]"

                  />

                </label>

              ))}

          </div>



          <div className="mt-4 flex flex-wrap items-center gap-3">

            {country.cv.style !== "gulf" ? (

              <label className="inline-flex min-h-[42px] items-center gap-2 rounded-[0.25rem] border-2 border-white/25 bg-[var(--bg-base)] px-3 py-2 text-xs font-bold uppercase tracking-[0.06em] text-[var(--text-primary)]">

                <input type="checkbox" checked={includePhoto} onChange={(e) => setIncludePhoto(e.target.checked)} />

                Include photo

              </label>

            ) : (

              <label className="inline-flex min-h-[42px] items-center gap-2 rounded-[0.25rem] border-2 border-white/25 bg-[var(--bg-base)] px-3 py-2 text-xs font-bold uppercase tracking-[0.06em] text-[var(--text-primary)]">

                <input type="checkbox" checked={includePhoto} onChange={(e) => setIncludePhoto(e.target.checked)} />

                Include photo (optional for ATS)

              </label>

            )}

            {includePhoto && country.cv.style !== "gulf" ? (

              <>

                <input

                  ref={fileRef}

                  type="file"

                  accept="image/*"

                  className="sr-only"

                  onChange={(e) => onPhotoChange(e.target.files?.[0] ?? null)}

                />

                <button type="button" onClick={() => fileRef.current?.click()} className="btn btn-secondary btn-sm min-h-[42px]">

                  Upload photo

                </button>

                {photo ? (

                  <button type="button" onClick={() => { setPhoto(null); if (fileRef.current) fileRef.current.value = ""; }} className="text-xs font-bold uppercase tracking-[0.06em] underline">

                    Remove photo

                  </button>

                ) : null}

              </>

            ) : null}

          </div>



          {[

            { label: isJapanese ? "自己PR (Self-PR)" : isGulf ? "Professional summary" : "Profile / summary", value: summary, set: setSummary, rows: 3, show: true, id: "cv-summary" },

            { label: isJapanese ? "職務経歴 (Work history for 職務経歴書)" : "Work experience (one line per role, with years)", value: experience, set: setExperience, rows: 4, show: false, id: "cv-experience" },

            { label: isJapanese ? "学歴 (Education)" : "Education", value: education, set: setEducation, rows: 3, show: false, id: "cv-education" },

            { label: "Skills", value: skills, set: setSkills, rows: 3, show: true, id: "cv-skills" },

            { label: isJapanese ? "語学 (Languages, e.g. Japanese N3)" : "Languages (CEFR, e.g. German B2)", value: languages, set: setLanguages, rows: 2, show: true, id: "cv-languages" },

            { label: "Career breaks / gaps (optional)", value: gapNote, set: setGapNote, rows: 2, show: !isGulf, id: "cv-gaps" },

          ]

            .filter((field) => field.show)

            .map((field) => (

              <label key={field.id} htmlFor={field.id} className="mt-4 block text-xs font-bold uppercase tracking-[0.08em] text-[var(--text-secondary)]">

                {field.label}

                <textarea

                  id={field.id}

                  rows={field.rows}

                  value={field.value}

                  onChange={(e) => field.set(e.target.value)}

                  className="mt-1 w-full rounded-[0.25rem] border-2 border-white/50 bg-transparent px-4 py-3 text-sm text-[var(--text-primary)]"

                />

              </label>

            ))}



          {/* Structured Experience Entries */}

          <div className="mt-6 space-y-4">

            <div className="flex items-center justify-between">

              <h3 className="text-xs font-bold uppercase tracking-[0.08em] text-[var(--text-primary)]">Work Experience</h3>

              <button type="button" onClick={addExperience} className="btn btn-secondary btn-sm min-h-[36px]">

                + Add Experience

              </button>

            </div>

            {experienceEntries.map((entry) => (

              <div key={entry.id} className="rounded-[0.25rem] border-2 border-white/25 bg-[var(--bg-base)] p-4 space-y-3">

                <div className="grid gap-3 sm:grid-cols-2">

                  <label className="text-xs font-bold uppercase tracking-[0.08em] text-[var(--text-secondary)]">

                    Job Title

                    <input

                      value={entry.jobTitle}

                      onChange={(e) => updateExperience(entry.id, "jobTitle", e.target.value)}

                      className="mt-1 min-h-[40px] w-full rounded-[0.25rem] border-2 border-white/50 bg-transparent px-3 py-2 text-sm font-bold text-[var(--text-primary)]"

                    />

                  </label>

                  <label className="text-xs font-bold uppercase tracking-[0.08em] text-[var(--text-secondary)]">

                    Company

                    <input

                      value={entry.company}

                      onChange={(e) => updateExperience(entry.id, "company", e.target.value)}

                      className="mt-1 min-h-[40px] w-full rounded-[0.25rem] border-2 border-white/50 bg-transparent px-3 py-2 text-sm font-bold text-[var(--text-primary)]"

                    />

                  </label>

                  <label className="text-xs font-bold uppercase tracking-[0.08em] text-[var(--text-secondary)]">

                    Start Date

                    <input

                      value={entry.startDate}

                      onChange={(e) => updateExperience(entry.id, "startDate", e.target.value)}

                      placeholder="e.g. 2020"

                      className="mt-1 min-h-[40px] w-full rounded-[0.25rem] border-2 border-white/50 bg-transparent px-3 py-2 text-sm font-bold text-[var(--text-primary)]"

                    />

                  </label>

                  <label className="text-xs font-bold uppercase tracking-[0.08em] text-[var(--text-secondary)]">

                    End Date

                    <input

                      value={entry.endDate}

                      onChange={(e) => updateExperience(entry.id, "endDate", e.target.value)}

                      placeholder="e.g. 2023 or Present"

                      className="mt-1 min-h-[40px] w-full rounded-[0.25rem] border-2 border-white/50 bg-transparent px-3 py-2 text-sm font-bold text-[var(--text-primary)]"

                    />

                  </label>

                </div>

                <label className="block text-xs font-bold uppercase tracking-[0.08em] text-[var(--text-secondary)]">

                  Achievements / Bullets

                  <textarea

                    rows={3}

                    value={entry.achievements}

                    onChange={(e) => updateExperience(entry.id, "achievements", e.target.value)}

                    className="mt-1 w-full rounded-[0.25rem] border-2 border-white/50 bg-transparent px-3 py-2 text-sm text-[var(--text-primary)]"

                  />

                </label>

                <div className="flex items-center gap-2">

                  <button

                    type="button"

                    onClick={() => void polishBullets(entry.id)}

                    disabled={entry.polishing || !entry.achievements.trim()}

                    className="btn btn-secondary btn-sm min-h-[36px]"

                  >

                    {entry.polishing ? "Polishing…" : "Polish Bullets"}

                  </button>

                  <button

                    type="button"

                    onClick={() => removeExperience(entry.id)}

                    className="text-xs font-bold uppercase tracking-[0.06em] text-red-400 underline"

                  >

                    Remove

                  </button>

                </div>

              </div>

            ))}

          </div>



          {/* Structured Education Entries */}

          <div className="mt-6 space-y-4">

            <div className="flex items-center justify-between">

              <h3 className="text-xs font-bold uppercase tracking-[0.08em] text-[var(--text-primary)]">Education</h3>

              <button type="button" onClick={addEducation} className="btn btn-secondary btn-sm min-h-[36px]">

                + Add Education

              </button>

            </div>

            {educationEntries.map((entry) => (

              <div key={entry.id} className="rounded-[0.25rem] border-2 border-white/25 bg-[var(--bg-base)] p-4 space-y-3">

                <div className="grid gap-3 sm:grid-cols-2">

                  <label className="text-xs font-bold uppercase tracking-[0.08em] text-[var(--text-secondary)]">

                    Degree / Qualification

                    <input

                      value={entry.degree}

                      onChange={(e) => updateEducation(entry.id, "degree", e.target.value)}

                      className="mt-1 min-h-[40px] w-full rounded-[0.25rem] border-2 border-white/50 bg-transparent px-3 py-2 text-sm font-bold text-[var(--text-primary)]"

                    />

                  </label>

                  <label className="text-xs font-bold uppercase tracking-[0.08em] text-[var(--text-secondary)]">

                    Institution

                    <input

                      value={entry.institution}

                      onChange={(e) => updateEducation(entry.id, "institution", e.target.value)}

                      className="mt-1 min-h-[40px] w-full rounded-[0.25rem] border-2 border-white/50 bg-transparent px-3 py-2 text-sm font-bold text-[var(--text-primary)]"

                    />

                  </label>

                  <label className="text-xs font-bold uppercase tracking-[0.08em] text-[var(--text-secondary)]">

                    Start Date

                    <input

                      value={entry.startDate}

                      onChange={(e) => updateEducation(entry.id, "startDate", e.target.value)}

                      placeholder="e.g. 2018"

                      className="mt-1 min-h-[40px] w-full rounded-[0.25rem] border-2 border-white/50 bg-transparent px-3 py-2 text-sm font-bold text-[var(--text-primary)]"

                    />

                  </label>

                  <label className="text-xs font-bold uppercase tracking-[0.08em] text-[var(--text-secondary)]">

                    End Date

                    <input

                      value={entry.endDate}

                      onChange={(e) => updateEducation(entry.id, "endDate", e.target.value)}

                      placeholder="e.g. 2022"

                      className="mt-1 min-h-[40px] w-full rounded-[0.25rem] border-2 border-white/50 bg-transparent px-3 py-2 text-sm font-bold text-[var(--text-primary)]"

                    />

                  </label>

                </div>

                <label className="block text-xs font-bold uppercase tracking-[0.08em] text-[var(--text-secondary)]">

                  Details

                  <textarea

                    rows={2}

                    value={entry.details}

                    onChange={(e) => updateEducation(entry.id, "details", e.target.value)}

                    className="mt-1 w-full rounded-[0.25rem] border-2 border-white/50 bg-transparent px-3 py-2 text-sm text-[var(--text-primary)]"

                  />

                </label>

                <button

                  type="button"

                  onClick={() => removeEducation(entry.id)}

                  className="text-xs font-bold uppercase tracking-[0.06em] text-red-400 underline"

                >

                  Remove

                </button>

              </div>

            ))}

          </div>



          {!isGulf ? (

            <div className="mt-4 rounded-[0.25rem] border-2 border-[var(--border-panel)] bg-[var(--bg-base)] p-3 text-xs text-[var(--text-primary)]">

              <p className="font-bold uppercase tracking-[0.08em]">Gap checker</p>

              <p className={`mt-1 ${gapCheck.gaps.length > 0 && !gapNote.trim() ? "font-bold text-red-400" : "text-[var(--text-secondary)]"}`}>{gapCheck.message}</p>

              {gapCheck.gaps.length > 0 && gapNote.trim() ? <p className="mt-1 text-emerald-400">Gap explanation added to the CV.</p> : null}

            </div>

          ) : null}



          <div className="mt-6 flex flex-wrap items-center gap-3">

            <button type="button" onClick={() => window.print()} className="btn btn-primary min-h-[44px]">

              Print / save as PDF

            </button>

            <button type="button" onClick={() => void runAiCheck()} disabled={checking} className="btn btn-secondary min-h-[44px]">

              {checking ? "Checking…" : "AI convention check"}

            </button>

            <SaveToolButton

              storageKey={`cv-${country.code}`}

              data={{ country: country.code, fullName, furigana, email, phone, city, nationality, visaStatus, noticePeriod, commute, summary, experience, education, skills, languages, gapNote, includePhoto }}

            />

          </div>

          {aiFeedback ? (

            <div className="mt-4 whitespace-pre-line rounded-[0.25rem] border-2 border-[var(--border-panel)] bg-[var(--bg-base)] p-3 text-sm text-[var(--text-primary)]" role="status">

              {aiFeedback}

            </div>

          ) : null}

        </section>



        <section className="mt-10 card rounded-[0.5rem] p-5 text-[var(--text-primary)] sm:p-6">

          <p className="text-xs font-bold uppercase tracking-[0.08em] text-[var(--text-secondary)]">Preview · {country.cv.label}</p>

        </section>

      </main>



            {/* Print / PDF preview: adapts to the selected regional template. */}
      <div id="cv-print" className={`mx-auto max-w-3xl bg-white p-8 text-black ${isJapanese ? "font-serif" : ""}`}>
        <CvPreview
          country={country}
          fullName={fullName}
          furigana={furigana}
          email={email}
          phone={phone}
          city={city}
          nationality={nationality}
          visaStatus={visaStatus}
          noticePeriod={noticePeriod}
          commute={commute}
          summary={summary}
          experience={experience}
          education={education}
          skills={skills}
          languages={languages}
          gapNote={gapNote}
          includePhoto={includePhoto}
          photo={photo}
          today={today}
          displayHeaders={displayHeaders}
          autoTranslate={autoTranslate}
          displaySummary={displaySummary}
          displayExperience={displayExperience}
          displayEducation={displayEducation}
          displaySkills={displaySkills}
          displayLanguages={displayLanguages}
          displayGapNote={displayGapNote}
          languageBadges={languageBadges}
          experienceEntries={experienceEntries}
          educationEntries={educationEntries}
        />
      </div>

    </>

  );

}

