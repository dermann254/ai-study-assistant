"use client";

import { useState } from "react";
import { useAuth } from "@/components/AuthProvider";
import { useLanguageContext } from "@/lib/language-context";
import { LANGUAGES } from "@/lib/languages";
import type { Level } from "@/lib/types";

export function AuthModal() {
  const auth = useAuth();
  const language = useLanguageContext();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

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
      await auth.signup(email, password, displayName || undefined);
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
      await auth.continueAsGuest();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not start guest session.");
    } finally {
      setBusy(false);
    }
  }

  const isProfile = auth.authMode === "profile" && auth.user;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/70 p-4" role="dialog" aria-modal="true">
      <div className="w-full max-w-md rounded-2xl border-2 border-ink bg-surface p-5 shadow-hard">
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
                <input
                  className="w-full rounded-xl border-2 border-ink bg-canvas px-3 py-2 text-sm"
                  placeholder="Display name"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                />
              ) : null}
              <input
                className="w-full rounded-xl border-2 border-ink bg-canvas px-3 py-2 text-sm"
                placeholder="Email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
              <input
                className="w-full rounded-xl border-2 border-ink bg-canvas px-3 py-2 text-sm"
                placeholder="Password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                minLength={8}
              />
              <p className="text-xs text-ink-soft">
                Target language: {language.resolveLanguage().name} · Level {language.level}
              </p>
              {error ? <p className="text-sm text-coral-deep">{error}</p> : null}
              <button type="submit" className="btn btn-primary w-full" disabled={busy}>
                {busy ? "Working…" : auth.authMode === "signup" ? "Create account" : "Log in"}
              </button>
            </form>

            <div className="mt-4 border-t-2 border-ink/20 pt-3">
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
      <p className="mb-1 text-[0.65rem] font-bold uppercase tracking-[0.12em] text-ink-soft">
        {text}
      </p>
    );
  }

  return (
    <form className="mt-4 space-y-3" onSubmit={save}>
      {fieldLabel("DISPLAY NAME")}
      <input
        className="w-full rounded-xl border-2 border-ink bg-canvas px-3 py-2 text-sm"
        value={displayName}
        onChange={(e) => setDisplayName(e.target.value)}
        placeholder="Display name"
      />
      {fieldLabel("BIO")}
      <textarea
        className="w-full rounded-xl border-2 border-ink bg-canvas px-3 py-2 text-sm"
        value={bio}
        onChange={(e) => setBio(e.target.value)}
        placeholder="Bio"
        rows={3}
      />
      {fieldLabel("TARGET LANGUAGE")}
      <select
        className="w-full rounded-xl border-2 border-ink bg-canvas px-3 py-2 text-sm focus:outline-none"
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
        className="w-full rounded-xl border-2 border-ink bg-canvas px-3 py-2 text-sm focus:outline-none"
        value={cefrLevel}
        onChange={(e) => setCefrLevel(e.target.value as Level)}
      >
        {levelOptions.map((item) => (
          <option key={item.value} value={item.value}>
            {item.label}
          </option>
        ))}
      </select>
      <div className="flex items-start gap-2 pt-1">
        <input
          id="profile-public"
          type="checkbox"
          checked={isPublicProfile}
          onChange={(e) => setIsPublicProfile(e.target.checked)}
          className="mt-0.5 h-4 w-4 rounded border-ink bg-canvas"
        />
        <label htmlFor="profile-public" className="text-sm font-medium text-ink cursor-pointer">
          Public Profile
        </label>
      </div>
      <p className="text-[0.65rem] text-ink-soft">
        Show your bio, streak, and study badge to other learners in the Community Hub.
      </p>
      {error ? <p className="text-sm text-coral-deep">{error}</p> : null}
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
