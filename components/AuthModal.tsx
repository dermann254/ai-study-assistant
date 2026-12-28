"use client";

import { useState } from "react";
import { useAuth } from "@/components/AuthProvider";
import { useLanguageContext } from "@/lib/language-context";
import { LANGUAGES, PRIMARY_LANGUAGES, TARGET_LANGUAGES } from "@/lib/languages";
import type { Level } from "@/lib/types";

const NATIVE_LANGUAGE_OPTIONS = [
  { code: "en", label: "English" },
  { code: "sw", label: "Swahili" },
  { code: "fr", label: "French" },
  { code: "es", label: "Spanish" },
  { code: "ar", label: "Arabic" },
  { code: "hi", label: "Hindi" },
  { code: "pt", label: "Portuguese" },
  { code: "de", label: "German" },
  { code: "other", label: "Other" },
];

export function AuthModal() {
  const auth = useAuth();
  const language = useLanguageContext();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [nativeLanguage, setNativeLanguage] = useState("en");
  const [targetLanguage, setTargetLanguage] = useState(language.languageCode);
  const [targetLevel, setTargetLevel] = useState<Level>("A1");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const isJapanese = targetLanguage === "ja";
  const levelPills = isJapanese
    ? [
        { level: "A1" as Level, label: "N5", sub: "Beginner" },
        { level: "A2" as Level, label: "N4", sub: "Elementary" },
        { level: "B1" as Level, label: "N3", sub: "Intermediate" },
        { level: "B2" as Level, label: "N2", sub: "Upper-Int" },
        { level: "C1" as Level, label: "N1", sub: "Advanced" },
      ]
    : [
        { level: "A1" as Level, label: "A1", sub: "Beginner" },
        { level: "A2" as Level, label: "A2", sub: "Elementary" },
        { level: "B1" as Level, label: "B1", sub: "Intermediate" },
        { level: "B2" as Level, label: "B2", sub: "Upper-Int" },
        { level: "C1" as Level, label: "C1", sub: "Advanced" },
        { level: "C2" as Level, label: "C2", sub: "Mastery" },
      ];
  const displayLevel = isJapanese
    ? ({ A1: "N5", A2: "N4", B1: "N3", B2: "N2", C1: "N1", C2: "N1" } as Record<string, string>)[targetLevel] ?? targetLevel
    : targetLevel;

  if (!auth.authOpen) return null;

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await auth.login(email, password);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not log in.");
    } finally {
      setBusy(false);
    }
  }

  async function handleSignup(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      // Set the active language and level to the chosen target before signup so
      // the account is created with the right course.
      if (targetLanguage !== language.languageCode) {
        language.setLanguageCode(targetLanguage);
      }
      if (targetLevel !== language.level) {
        language.setLevel(targetLevel);
      }
      await auth.signup(email, password, displayName || undefined, nativeLanguage, targetLanguage, targetLevel);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create account.");
    } finally {
      setBusy(false);
    }
  }

  async function handleGuest() {
    setBusy(true);
    setError(null);
    try {
      await auth.continueAsGuest(targetLanguage, targetLevel);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not start guest session.");
    } finally {
      setBusy(false);
    }
  }

  const isProfile = auth.authMode === "profile" && auth.user;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-white/5 backdrop-blur-lg p-4" role="dialog" aria-modal="true">
      <div className="w-full max-w-md max-h-[90vh] overflow-y-auto rounded-2xl border-2 border-white/10 bg-white/5 backdrop-blur-lg p-5 ">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-2xl uppercase">
            {isProfile ? "Profile" : auth.authMode === "signup" ? "Sign up" : "Log in"}
          </h2>
          <button type="button" className="btn btn-ghost btn-sm" onClick={auth.closeAuth}>
            Close
          </button>
        </div>

        {isProfile ? (
          <ProfileForm />
        ) : (
          <>
            <div className="mt-3 flex gap-2">
              <button
                type="button"
                className={`btn btn-sm ${auth.authMode === "login" ? "btn-primary" : "btn-secondary"}`}
                onClick={() => auth.openAuth("login")}
              >
                Log in
              </button>
              <button
                type="button"
                className={`btn btn-sm ${auth.authMode === "signup" ? "btn-primary" : "btn-secondary"}`}
                onClick={() => auth.openAuth("signup")}
              >
                Sign up
              </button>
            </div>

            <form className="mt-4 space-y-3" onSubmit={auth.authMode === "signup" ? handleSignup : handleLogin}>
              {auth.authMode === "signup" ? (
                <>
                  <input
                    className="w-full rounded-xl border-2 border-white/10 bg-zinc-900/45 backdrop-blur-md border border-white/10 px-3 py-2 text-sm"
                    placeholder="Display name"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                  />
                  <label className="block text-xs font-bold uppercase tracking-[0.12em] text-white-soft">
                    I speak (native language)
                    <select
                      className="mt-1 w-full rounded-xl border-2 border-white/10 bg-zinc-900/45 backdrop-blur-md border border-white/10 px-3 py-2 text-sm"
                      value={nativeLanguage}
                      onChange={(e) => setNativeLanguage(e.target.value)}
                    >
                      {NATIVE_LANGUAGE_OPTIONS.map((opt) => (
                        <option key={opt.code} value={opt.code}>{opt.label}</option>
                      ))}
                    </select>
                  </label>
                  <label className="block text-xs font-bold uppercase tracking-[0.12em] text-white-soft">
                    I want to learn (target language)
                    <div className="mt-1 grid grid-cols-4 gap-2">
                      {PRIMARY_LANGUAGES.map((code) => {
                        const cfg = TARGET_LANGUAGES[code];
                        if (!cfg) return null;
                        const active = targetLanguage === code;
                        return (
                          <button
                            key={code}
                            type="button"
                            className={`flex flex-col items-center gap-1 rounded-xl border-2 px-2 py-2 text-xs font-bold ${
                              active ? "border-white/10 bg-[var(--brand-primary)] text-[var(--brand-primary-text)]" : "border-white/10 bg-zinc-900/45 backdrop-blur-md border border-white/10 text-white"
                            }`}
                            onClick={() => setTargetLanguage(code)}
                          >
                            <span className="text-lg">{cfg.flag}</span>
                            <span>{cfg.name}</span>
                          </button>
                        );
                      })}
                    </div>
                  </label>
                  <label className="block text-xs font-bold uppercase tracking-[0.12em] text-white-soft">
                    My current level
                    <div className="mt-1 flex flex-wrap gap-2">
                      {levelPills.map((pill) => {
                        const active = targetLevel === pill.level;
                        return (
                          <button
                            key={pill.label}
                            type="button"
                            className={`rounded-xl border-2 px-3 py-1.5 text-xs font-bold ${
                              active
                                ? "border-white/10 bg-[var(--brand-primary)] text-[var(--brand-primary-text)]"
                                : "border-white/10 bg-zinc-900/45 backdrop-blur-md border border-white/10 text-white"
                            }`}
                            onClick={() => setTargetLevel(pill.level)}
                          >
                            <span className="block">{pill.label}</span>
                            <span className="block text-[0.6rem] font-normal opacity-70">{pill.sub}</span>
                          </button>
                        );
                      })}
                    </div>
                    <p className="mt-1 text-[0.65rem] font-normal normal-case tracking-normal text-white-soft">
                      Not sure? Take the 10-question test after signup. (Default: {isJapanese ? "N5" : "A1"})
                    </p>
                  </label>
                </>
              ) : null}
              <input
                className="w-full rounded-xl border-2 border-white/10 bg-zinc-900/45 backdrop-blur-md border border-white/10 px-3 py-2 text-sm"
                placeholder="Email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
              <input
                className="w-full rounded-xl border-2 border-white/10 bg-zinc-900/45 backdrop-blur-md border border-white/10 px-3 py-2 text-sm"
                placeholder="Password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                minLength={8}
              />
                              <p className="text-xs text-white-soft">
                Target language: {TARGET_LANGUAGES[targetLanguage]?.name ?? targetLanguage} · Level {displayLevel}
              </p>
              {error ? <p className="text-sm text-red-400">{error}</p> : null}
              <button type="submit" className="btn btn-primary w-full" disabled={busy}>
                {busy ? "Working…" : auth.authMode === "signup" ? "Create account" : "Log in"}
              </button>
            </form>

            <div className="mt-4 border-t-2 border-white/10 pt-3">
              <button type="button" className="btn btn-secondary w-full" onClick={handleGuest} disabled={busy}>
                Continue as Guest
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

function ProfileForm() {
  const auth = useAuth();
  const language = useLanguageContext();
  const user = auth.user!;
  const [displayName, setDisplayName] = useState(user.displayName);
  const [bio, setBio] = useState(user.bio ?? "");
  const [targetLanguage, setTargetLanguage] = useState(user.targetLanguage);
  const [nativeLanguage, setNativeLanguage] = useState(user.nativeLanguage ?? "en");
  const [cefrLevel, setCefrLevel] = useState(user.cefrLevel);
  const [levelOptions, setLevelOptions] = useState<{ value: Level; label: string }[]>(cefrOptionsFor(user.targetLanguage));
  const [isPublicProfile, setIsPublicProfile] = useState(Boolean(user.isPublicProfile));
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  /** Readable target-language dropdown options from the shared registry. */
  const languageOptions = LANGUAGES.map((item) => ({
    value: item.code,
    label: `${item.name} — ${item.nativeName}`,
  }));

  /** CEFR level options, with the matching exam tier appended when the
   * selected language has an official native exam scale. */
  function cefrOptionsFor(code: string): { value: Level; label: string }[] {
    const tiers: Record<string, Record<Level, string>> = {
      ja: { A1: "JLPT N5", A2: "JLPT N4", B1: "JLPT N3", B2: "JLPT N2", C1: "JLPT N1", C2: "JLPT N1" },
      zh: { A1: "HSK 1", A2: "HSK 2", B1: "HSK 3", B2: "HSK 4", C1: "HSK 5", C2: "HSK 6" },
      ko: { A1: "TOPIK I", A2: "TOPIK I", B1: "TOPIK II", B2: "TOPIK II", C1: "TOPIK II", C2: "TOPIK II" },
    };
    const tierByLevel = tiers[code];
    const labels: Record<Level, string> = {
      A1: "A1 — Beginner",
      A2: "A2 — Elementary",
      B1: "B1 — Intermediate",
      B2: "B2 — Upper-Intermediate",
      C1: "C1 — Advanced",
      C2: "C2 — Mastery",
    };
    return ["A1", "A2", "B1", "B2", "C1", "C2"].map((level) => {
      const tier = tierByLevel?.[level as Level];
      return {
        value: level as Level,
        label: tier ? `${labels[level as Level]} (${tier})` : labels[level as Level],
      };
    });
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await auth.updateProfile({
        displayName,
        bio,
        targetLanguage,
        nativeLanguage,
        cefrLevel,
        isPublicProfile,
      });
      // Sync the active navbar language/level immediately so the Library,
      // AI Study Coach, Mock Exam and Community study room update without
      // requiring a page reload.
      if (targetLanguage !== language.languageCode) {
        language.setLanguageCode(targetLanguage);
      }
      if (cefrLevel !== language.level) {
        language.setLevel(cefrLevel as Level);
      }
      auth.closeAuth();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save profile.");
    } finally {
      setBusy(false);
    }
  }

  function fieldLabel(text: string) {
    return (
      <p className="mb-1 text-[0.65rem] font-bold uppercase tracking-[0.12em] text-white-soft">
        {text}
      </p>
    );
  }

  return (
    <form className="mt-4 space-y-3" onSubmit={save}>
      {fieldLabel("DISPLAY NAME")}
      <input
        className="w-full rounded-xl border-2 border-white/10 bg-zinc-900/45 backdrop-blur-md border border-white/10 px-3 py-2 text-sm"
        value={displayName}
        onChange={(e) => setDisplayName(e.target.value)}
        placeholder="Display name"
      />
      {fieldLabel("BIO")}
      <textarea
        className="w-full rounded-xl border-2 border-white/10 bg-zinc-900/45 backdrop-blur-md border border-white/10 px-3 py-2 text-sm"
        value={bio}
        onChange={(e) => setBio(e.target.value)}
        placeholder="Bio"
        rows={3}
      />
      {fieldLabel("TARGET LANGUAGE")}
      <select
        className="w-full rounded-xl border-2 border-white/10 bg-zinc-900/45 backdrop-blur-md border border-white/10 px-3 py-2 text-sm focus:outline-none"
        value={targetLanguage}
        onChange={(e) => {
          const code = e.target.value;
          setTargetLanguage(code);
          setLevelOptions(cefrOptionsFor(code));
        }}
      >
        {languageOptions.map((item) => (
          <option key={item.value} value={item.value}>
            {item.label}
          </option>
        ))}
      </select>
      {fieldLabel("CEFR LEVEL")}
      <select
        className="w-full rounded-xl border-2 border-white/10 bg-zinc-900/45 backdrop-blur-md border border-white/10 px-3 py-2 text-sm focus:outline-none"
        value={cefrLevel}
        onChange={(e) => setCefrLevel(e.target.value as Level)}
      >
        {levelOptions.map((item) => (
          <option key={item.value} value={item.value}>
            {item.label}
          </option>
        ))}
      </select>
      {fieldLabel("NATIVE LANGUAGE")}
      <select
        className="w-full rounded-xl border-2 border-white/10 bg-zinc-900/45 backdrop-blur-md border border-white/10 px-3 py-2 text-sm focus:outline-none"
        value={nativeLanguage}
        onChange={(e) => setNativeLanguage(e.target.value)}
      >
        {NATIVE_LANGUAGE_OPTIONS.map((opt) => (
          <option key={opt.code} value={opt.code}>{opt.label}</option>
        ))}
      </select>
      <div className="flex items-start gap-2 pt-1">
        <input
          id="profile-public"
          type="checkbox"
          checked={isPublicProfile}
          onChange={(e) => setIsPublicProfile(e.target.checked)}
          className="mt-0.5 h-4 w-4 rounded border-white/10 bg-zinc-900/45 backdrop-blur-md border border-white/10"
        />
        <label htmlFor="profile-public" className="text-sm font-medium text-white cursor-pointer">
          Public Profile
        </label>
      </div>
      <p className="text-[0.65rem] text-white-soft">
        Show your bio, streak, and study badge to other learners in the Community Hub.
      </p>
      {error ? <p className="text-sm text-red-400">{error}</p> : null}
      <div className="flex gap-2">
        <button type="submit" className="btn btn-primary flex-1" disabled={busy}>
          {busy ? "Saving…" : "Save profile"}
        </button>
        <button type="button" className="btn btn-secondary" onClick={auth.logout}>
          Log out
        </button>
      </div>
    </form>
  );
}
