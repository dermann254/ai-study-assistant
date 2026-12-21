"use client";

import { useEffect, useMemo, useState } from "react";
import { SiteHeader } from "@/components/SiteHeader";
import { useLanguageContext } from "@/lib/language-context";
import { useAuth } from "@/components/AuthProvider";
import { getLanguageFlag, LANGUAGES, PRIMARY_LANGUAGES } from "@/lib/languages";
import {
  getExamBodiesForLanguage,
  getTestCentersForExamBody,
  type ExamBody,
  type TestCenter,
} from "@/lib/exam-bodies";
import {
  Calendar,
  CheckCircle2,
  Clock,
  ExternalLink,
  FileText,
  Globe,
  MapPin,
  Shield,
  Users,
} from "lucide-react";

const SUPPORTED_LANGUAGES = PRIMARY_LANGUAGES
  .map((code) => LANGUAGES.find((language) => language.code === code))
  .filter((item): item is (typeof LANGUAGES)[number] => Boolean(item));

export default function BookExamPage() {
  const { languageCode, setLanguageCode, targetConfig } = useLanguageContext();
  const auth = useAuth();

  const examBodies = useMemo(() => getExamBodiesForLanguage(languageCode), [languageCode]);

  const [selectedBodyId, setSelectedBodyId] = useState<string | null>(null);
  const [selectedLevel, setSelectedLevel] = useState<string>("");
  const [bookingType, setBookingType] = useState<string>("Full Exam (All 4 Modules)");
  const [selectedCenterId, setSelectedCenterId] = useState<string | null>(null);
  const [preferredDate, setPreferredDate] = useState<string>("");
  const [step, setStep] = useState(1);

  const [bookingForm, setBookingForm] = useState({
    fullName: "",
    email: "",
    testCenter: "",
    examDate: "",
  });
  const [bookingSaved, setBookingSaved] = useState(false);
  const [countdown, setCountdown] = useState<string>("");

  // Live exam dates state
  const [liveSessions, setLiveSessions] = useState<any[]>([]);
  const [liveLoading, setLiveLoading] = useState(false);
  const [liveFallbackNote, setLiveFallbackNote] = useState<string | null>(null);
  const [liveSourceUrl, setLiveSourceUrl] = useState<string | null>(null);

  const selectedBody = useMemo(
    () => examBodies.find((b) => b.id === selectedBodyId) ?? null,
    [examBodies, selectedBodyId],
  );

  const availableCenters = useMemo(
    () => (selectedBodyId ? getTestCentersForExamBody(languageCode, selectedBodyId) : []),
    [languageCode, selectedBodyId],
  );

  const selectedCenter = useMemo(
    () => availableCenters.find((c) => c.id === selectedCenterId) ?? null,
    [availableCenters, selectedCenterId],
  );

  // Reset selections when language changes
  useEffect(() => {
    setSelectedBodyId(null);
    setSelectedLevel("");
    setBookingType("Full Exam (All 4 Modules)");
    setSelectedCenterId(null);
    setPreferredDate("");
    setStep(1);
    setBookingSaved(false);
    setLiveSessions([]);
    setLiveFallbackNote(null);
    setLiveSourceUrl(null);
  }, [languageCode]);

  // Set default level when body selected
  useEffect(() => {
    if (selectedBody && selectedBody.levels.length > 0 && !selectedLevel) {
      setSelectedLevel(selectedBody.levels[0]);
    }
  }, [selectedBody, selectedLevel]);

  // Fetch live exam dates
  async function fetchLiveDates() {
    if (!selectedBody || !selectedCenter) return;
    setLiveLoading(true);
    setLiveSessions([]);
    setLiveFallbackNote(null);
    try {
      const res = await fetch("/api/exams/live-dates", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          examBodyId: selectedBody.id,
          examBody: selectedBody.name,
          level: selectedLevel,
          city: selectedCenter.city,
          sourceUrl: selectedCenter.examDatesUrl,
        }),
      });
      const data = await res.json();
      setLiveSessions(Array.isArray(data.sessions) ? data.sessions : []);
      setLiveFallbackNote(data.fallbackNote ?? null);
      setLiveSourceUrl(data.sourceUrl ?? selectedCenter.examDatesUrl);
    } catch (err) {
      console.error("[book-exam] live dates fetch failed:", err);
      setLiveFallbackNote("Could not fetch live exam dates. Please check the official portal.");
      setLiveSourceUrl(selectedCenter.examDatesUrl);
    } finally {
      setLiveLoading(false);
    }
  }

  // Auto-trigger live dates when exam body or center changes
  useEffect(() => {
    if (selectedBody && selectedCenter) {
      fetchLiveDates();
    } else {
      setLiveSessions([]);
      setLiveFallbackNote(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedBodyId, selectedCenterId, selectedLevel]);

  // Countdown timer
  useEffect(() => {
    if (!bookingSaved || !bookingForm.examDate) return;
    const interval = setInterval(() => {
      const examDate = new Date(bookingForm.examDate).getTime();
      const now = Date.now();
      const diff = examDate - now;
      if (diff <= 0) {
        setCountdown("Exam day!");
        return;
      }
      const days = Math.floor(diff / (1000 * 60 * 60 * 24));
      const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
      const mins = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
      setCountdown(`${days}d ${hours}h ${mins}m`);
    }, 1000);
    return () => clearInterval(interval);
  }, [bookingSaved, bookingForm.examDate]);

  function handleSaveBooking() {
    if (!bookingForm.fullName || !bookingForm.email || !bookingForm.examDate) return;
    const booking = {
      ...bookingForm,
      examBody: selectedBody?.name ?? "",
      level: selectedLevel,
      bookingType,
      languageCode,
      savedAt: new Date().toISOString(),
    };
    // Save to localStorage
    try {
      const existing = JSON.parse(localStorage.getItem("exam_bookings") ?? "[]");
      existing.push(booking);
      localStorage.setItem("exam_bookings", JSON.stringify(existing));
    } catch {
      // ignore
    }
    setBookingSaved(true);
  }

  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-[1440px] px-4 pb-20 pt-6 sm:px-6 sm:pt-10 lg:px-10">
        {/* Hero */}
        <section className="hero-dark relative overflow-hidden rounded-[0.5rem] border-2 border-ink p-5 text-surface shadow-hard sm:p-8 lg:p-12">
          <div className="inline-flex items-center gap-2 rounded-[0.2rem] border border-[var(--brand-border)]/70 px-2.5 py-1 text-[0.66rem] font-bold uppercase tracking-[0.16em] text-[var(--brand-primary)]">
            <span className="h-1.5 w-1.5 bg-[var(--brand-primary)]" aria-hidden="true" />
            Book Official Exam
          </div>
          <h1 className="mt-4 max-w-4xl font-display text-3xl uppercase leading-[0.95] tracking-tight sm:text-5xl">
            {targetConfig.name} <span className="text-[var(--brand-primary)]">Official Exam Booking</span>.
          </h1>
          <p className="mt-4 max-w-2xl text-base leading-relaxed text-surface/80">
            Find accredited exam bodies, test centers, and book your official language exam. Sync your exam date to your roadmap for countdown tracking.
          </p>

          <div className="mt-6">
            <p className="flex items-center gap-1.5 text-[0.66rem] font-bold uppercase tracking-[0.14em] text-[var(--brand-primary)]">
              <Globe className="h-3.5 w-3.5" aria-hidden="true" /> Target language
            </p>
            <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label="Target language">
              {SUPPORTED_LANGUAGES.map((item) => {
                const active = item.code === languageCode;
                return (
                  <button
                    key={item.code}
                    type="button"
                    onClick={() => setLanguageCode(item.code)}
                    aria-pressed={active}
                    className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-[0.25rem] border-2 px-2.5 py-1.5 text-xs font-bold transition-colors ${
                      active
                        ? "border-[var(--brand-border)] bg-[var(--brand-primary)] text-[var(--brand-primary-text)]"
                        : "border-surface/40 bg-ink/30 text-surface hover:border-[var(--brand-border)] hover:text-[var(--brand-primary)]"
                    }`}
                  >
                    <span aria-hidden="true">{getLanguageFlag(item.code)}</span>
                    {item.name}
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* Step 1: Choose Exam Body & Format */}
        <section className="mt-8 card rounded-[0.5rem] p-5 text-ink sm:p-6">
          <div className="flex items-center gap-3">
            <span className="flex h-8 w-8 items-center justify-center rounded-full border-2 border-ink bg-[var(--brand-primary)] text-sm font-bold text-[var(--brand-primary-text)]">
              1
            </span>
            <h2 className="font-display text-xl uppercase leading-none tracking-tight text-ink">
              Choose Exam Body & Format
            </h2>
          </div>

          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {examBodies.map((body) => (
              <button
                key={body.id}
                type="button"
                onClick={() => {
                  setSelectedBodyId(body.id);
                  setSelectedLevel(body.levels[0] ?? "");
                  setStep(2);
                }}
                className={`card flex flex-col gap-2 p-4 text-left transition-transform hover:-translate-y-0.5 ${
                  selectedBodyId === body.id ? "border-[var(--brand-primary)] bg-[var(--brand-primary)]/10" : ""
                }`}
              >
                <div className="flex items-center gap-2">
                  <Shield className="h-4 w-4 text-[var(--brand-primary)]" aria-hidden="true" />
                  <h3 className="font-display text-lg uppercase leading-none tracking-tight text-ink">{body.name}</h3>
                </div>
                <p className="text-xs text-ink-soft">{body.description}</p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {body.levels.map((level) => (
                    <span key={level} className="rounded-[0.2rem] border border-ink/30 bg-canvas px-1.5 py-0.5 text-[0.62rem] font-bold uppercase tracking-[0.08em] text-ink-soft">
                      {level}
                    </span>
                  ))}
                </div>
                <div className="mt-2 grid grid-cols-2 gap-2 text-xs text-ink-soft">
                  <div>
                    <span className="font-bold text-ink">Fee:</span> {body.typicalFee}
                  </div>
                  <div>
                    <span className="font-bold text-ink">Results:</span> {body.resultTurnaround}
                  </div>
                </div>
                <div className="mt-1 flex flex-wrap gap-1">
                  {body.recognition.map((tag) => (
                    <span key={tag} className="rounded-[0.2rem] border border-[var(--brand-border)]/50 bg-[var(--brand-primary)]/20 px-1.5 py-0.5 text-[0.62rem] font-bold uppercase tracking-[0.08em] text-ink">
                      {tag}
                    </span>
                  ))}
                </div>
              </button>
            ))}
          </div>

          {selectedBody && (
            <div className="mt-6 grid gap-4 sm:grid-cols-2">
              <div>
                <label className="text-xs font-bold uppercase tracking-[0.08em] text-ink-soft" htmlFor="level-select">
                  Level
                </label>
                <select
                  id="level-select"
                  value={selectedLevel}
                  onChange={(e) => setSelectedLevel(e.target.value)}
                  className="mt-1 min-h-[46px] w-full rounded-[0.25rem] border-2 border-surface/50 bg-transparent px-4 py-3 text-sm font-bold text-ink"
                >
                  {selectedBody.levels.map((level) => (
                    <option key={level} value={level}>
                      {level}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-xs font-bold uppercase tracking-[0.08em] text-ink-soft" htmlFor="booking-type">
                  Booking Type
                </label>
                <select
                  id="booking-type"
                  value={bookingType}
                  onChange={(e) => setBookingType(e.target.value)}
                  className="mt-1 min-h-[46px] w-full rounded-[0.25rem] border-2 border-surface/50 bg-transparent px-4 py-3 text-sm font-bold text-ink"
                >
                  {selectedBody.moduleOptions.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}
        </section>

        {/* Step 2: Find Test Center & Exam Session Date */}
        {step >= 2 && selectedBody && (
          <section className="mt-8 card rounded-[0.5rem] p-5 text-ink sm:p-6">
            <div className="flex items-center gap-3">
              <span className="flex h-8 w-8 items-center justify-center rounded-full border-2 border-ink bg-[var(--brand-primary)] text-sm font-bold text-[var(--brand-primary-text)]">
                2
              </span>
              <h2 className="font-display text-xl uppercase leading-none tracking-tight text-ink">
                Find Test Center & Exam Session Date
              </h2>
            </div>

            <p className="mt-3 text-xs font-bold text-coral-deep">
              Book 4–6 weeks before exam date as seats fill fast.
            </p>

            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <div>
                <label className="text-xs font-bold uppercase tracking-[0.08em] text-ink-soft" htmlFor="preferred-date">
                  Preferred Exam Month / Date
                </label>
                <input
                  id="preferred-date"
                  type="date"
                  value={preferredDate}
                  onChange={(e) => setPreferredDate(e.target.value)}
                  className="mt-1 min-h-[46px] w-full rounded-[0.25rem] border-2 border-surface/50 bg-transparent px-4 py-3 text-sm font-bold text-ink"
                />
              </div>
            </div>

            {/* Live Official Exam Dates */}
            {selectedBody && selectedCenter && (
              <div className="mt-6 rounded-[0.25rem] border-2 border-ink bg-canvas p-4">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-display text-lg uppercase leading-none tracking-tight text-ink">
                    Live Official Exam Dates
                  </h3>
                  <button
                    type="button"
                    onClick={() => void fetchLiveDates()}
                    disabled={liveLoading}
                    className="btn btn-secondary min-h-[36px] text-xs"
                  >
                    {liveLoading ? "Checking..." : "🔍 CHECK LIVE OFFICIAL DATES"}
                  </button>
                </div>

                {liveLoading && (
                  <div className="mt-4 space-y-2">
                    <p className="text-sm text-ink-soft animate-pulse">
                      Checking official {selectedBody.name} schedule for {selectedCenter.city}...
                    </p>
                    <div className="h-16 rounded bg-ink/10 animate-pulse" />
                    <div className="h-16 rounded bg-ink/10 animate-pulse" />
                  </div>
                )}

                {!liveLoading && liveSessions.length > 0 && (
                  <div className="mt-4 grid gap-3 sm:grid-cols-2">
                    {liveSessions.map((session: any) => (
                      <div
                        key={session.id}
                        className="card flex flex-col gap-2 p-3"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-sm text-ink">{session.examDate}</span>
                          <span
                            className={`rounded-[0.2rem] px-1.5 py-0.5 text-[0.62rem] font-bold uppercase tracking-[0.08em] ${
                              session.availability === "Open"
                                ? "bg-mint-deep/20 text-mint-deep"
                                : session.availability === "Limited"
                                  ? "bg-coral-deep/20 text-coral-deep"
                                  : "bg-ink/10 text-ink-soft"
                            }`}
                          >
                            {session.availability}
                          </span>
                        </div>
                        {session.registrationPeriod && (
                          <p className="text-xs text-ink-soft">
                            Registration: {session.registrationPeriod}
                          </p>
                        )}
                        {session.fee && (
                          <p className="text-xs text-ink-soft">Fee: {session.fee}</p>
                        )}
                        {session.format && (
                          <p className="text-xs text-ink-soft">Format: {session.format}</p>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setPreferredDate(session.examDate);
                            setBookingForm((prev) => ({ ...prev, examDate: session.examDate }));
                            setStep(3);
                          }}
                          className="btn btn-primary min-h-[36px] text-xs mt-1"
                        >
                          Select This Date →
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                {!liveLoading && liveSessions.length === 0 && liveFallbackNote && (
                  <div className="mt-4 rounded-[0.25rem] border-2 border-ink bg-canvas p-3">
                    <p className="text-sm text-ink-soft">{liveFallbackNote}</p>
                    {liveSourceUrl && (
                      <a
                        href={liveSourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn btn-secondary mt-2 inline-flex min-h-[36px] items-center gap-2 text-xs"
                      >
                        Open Official {selectedBody.name} Date Calendar ↗
                      </a>
                    )}
                  </div>
                )}
              </div>
            )}

            <div className="mt-4">
              <p className="text-xs font-bold uppercase tracking-[0.08em] text-ink-soft">Accredited Test Centers</p>
              <div className="mt-2 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {availableCenters.length === 0 && (
                  <p className="text-sm text-ink-soft">No test centers found for this exam body. Check the official portal for locations.</p>
                )}
                {availableCenters.map((center) => (
                  <button
                    key={center.id}
                    type="button"
                    onClick={() => {
                      setSelectedCenterId(center.id);
                      setBookingForm((prev) => ({ ...prev, testCenter: center.name }));
                      setStep(3);
                    }}
                    className={`card flex flex-col gap-1 p-3 text-left transition-transform hover:-translate-y-0.5 ${
                      selectedCenterId === center.id ? "border-[var(--brand-primary)] bg-[var(--brand-primary)]/10" : ""
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <MapPin className="h-4 w-4 text-[var(--brand-primary)]" aria-hidden="true" />
                      <h3 className="font-bold text-sm text-ink">{center.name}</h3>
                    </div>
                    <p className="text-xs text-ink-soft">
                      {center.city}, {center.country}
                    </p>
                  </button>
                ))}
              </div>
            </div>
          </section>
        )}

        {/* Step 3: Complete Booking */}
        {step >= 3 && selectedBody && (
          <section className="mt-8 card rounded-[0.5rem] p-5 text-ink sm:p-6">
            <div className="flex items-center gap-3">
              <span className="flex h-8 w-8 items-center justify-center rounded-full border-2 border-ink bg-[var(--brand-primary)] text-sm font-bold text-[var(--brand-primary-text)]">
                3
              </span>
              <h2 className="font-display text-xl uppercase leading-none tracking-tight text-ink">
                Complete Booking
              </h2>
            </div>

            <div className="mt-6 grid gap-6 lg:grid-cols-2">
              {/* Option A: Official Direct Portal */}
              <div className="rounded-[0.25rem] border-2 border-ink bg-canvas p-4">
                <h3 className="font-display text-lg uppercase leading-none tracking-tight text-ink">
                  Option A — Book Directly on Official Portal
                </h3>
                <p className="mt-2 text-sm text-ink-soft">
                  Register on the official {selectedBody.name} website to book your exam seat.
                </p>
                <a
                  href={selectedBody.officialUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-primary mt-4 inline-flex min-h-[44px] items-center gap-2"
                >
                  <ExternalLink className="h-4 w-4" aria-hidden="true" />
                  Book Directly on {selectedBody.name} Portal ↗
                </a>

                <div className="mt-4">
                  <p className="text-xs font-bold uppercase tracking-[0.08em] text-ink-soft">Required Documents Checklist</p>
                  <ul className="mt-2 space-y-1 text-sm text-ink">
                    <li className="flex items-center gap-2">
                      <CheckCircle2 className="h-4 w-4 text-mint-deep" aria-hidden="true" />
                      Valid Passport / ID
                    </li>
                    <li className="flex items-center gap-2">
                      <CheckCircle2 className="h-4 w-4 text-mint-deep" aria-hidden="true" />
                      Passport photo
                    </li>
                    <li className="flex items-center gap-2">
                      <CheckCircle2 className="h-4 w-4 text-mint-deep" aria-hidden="true" />
                      Payment confirmation
                    </li>
                  </ul>
                </div>
              </div>

              {/* Option B: Save Exam Seat & Sync Countdown */}
              <div className="rounded-[0.25rem] border-2 border-ink bg-canvas p-4">
                <h3 className="font-display text-lg uppercase leading-none tracking-tight text-ink">
                  Option B — Save Exam Seat & Sync to Roadmap
                </h3>
                <p className="mt-2 text-sm text-ink-soft">
                  Save your exam booking and get a live countdown on your roadmap.
                </p>

                {!bookingSaved ? (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      handleSaveBooking();
                    }}
                    className="mt-4 space-y-3"
                  >
                    <div>
                      <label className="text-xs font-bold uppercase tracking-[0.08em] text-ink-soft" htmlFor="full-name">
                        Full Name
                      </label>
                      <input
                        id="full-name"
                        type="text"
                        value={bookingForm.fullName}
                        onChange={(e) => setBookingForm((prev) => ({ ...prev, fullName: e.target.value }))}
                        required
                        className="mt-1 min-h-[46px] w-full rounded-[0.25rem] border-2 border-surface/50 bg-transparent px-4 py-3 text-sm font-bold text-ink"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-bold uppercase tracking-[0.08em] text-ink-soft" htmlFor="email">
                        Email
                      </label>
                      <input
                        id="email"
                        type="email"
                        value={bookingForm.email}
                        onChange={(e) => setBookingForm((prev) => ({ ...prev, email: e.target.value }))}
                        required
                        className="mt-1 min-h-[46px] w-full rounded-[0.25rem] border-2 border-surface/50 bg-transparent px-4 py-3 text-sm font-bold text-ink"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-bold uppercase tracking-[0.08em] text-ink-soft" htmlFor="exam-date">
                        Target Exam Date
                      </label>
                      <input
                        id="exam-date"
                        type="date"
                        value={bookingForm.examDate}
                        onChange={(e) => setBookingForm((prev) => ({ ...prev, examDate: e.target.value }))}
                        required
                        className="mt-1 min-h-[46px] w-full rounded-[0.25rem] border-2 border-surface/50 bg-transparent px-4 py-3 text-sm font-bold text-ink"
                      />
                    </div>
                    <button type="submit" className="btn btn-primary min-h-[44px] w-full">
                      <Calendar className="h-4 w-4" aria-hidden="true" />
                      Save Exam Seat
                    </button>
                  </form>
                ) : (
                  <div className="mt-4 rounded-[0.25rem] border-2 border-ink bg-[var(--brand-primary)] p-4 text-[var(--brand-primary-text)]">
                    <p className="font-display text-xl uppercase leading-none">Exam Booked!</p>
                    <p className="mt-2 text-sm">
                      {selectedBody.name} — {selectedLevel} — {bookingForm.testCenter}
                    </p>
                    <div className="mt-3 flex items-center gap-2">
                      <Clock className="h-5 w-5" aria-hidden="true" />
                      <span className="font-display text-2xl">{countdown}</span>
                      <span className="text-sm">until exam day</span>
                    </div>
                    <a
                      href={`/mock-exam?body=${selectedBody.id}&level=${selectedLevel}`}
                      className="btn btn-secondary mt-4 inline-flex min-h-[44px] items-center gap-2"
                    >
                      <FileText className="h-4 w-4" aria-hidden="true" />
                      Practice Mock Exam for {selectedBody.name} {selectedLevel} →
                    </a>
                  </div>
                )}
              </div>
            </div>
          </section>
        )}
      </main>
    </>
  );
}
