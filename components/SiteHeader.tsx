"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { BookOpen, ClipboardCheck, Globe, GraduationCap, Headphones, House, LoaderCircle, Menu, Mic, PenLine, RotateCcw, User, Users, Volume2, X } from "lucide-react";
import { useLanguageContext } from "@/lib/language-context";
import { useAuth } from "@/components/AuthProvider";
import { AuthModal } from "@/components/AuthModal";
import { getPreviewSentence, LANGUAGES, OTHER_LANGUAGE_CODE } from "@/lib/languages";
import { speakText } from "@/lib/speech-client";

export function SiteHeader() {
  const pathname = usePathname();
  const { languageCode, setLanguageCode, skillLabels, voiceGender, setVoiceGender, resolveLanguage } = useLanguageContext();
  const auth = useAuth();
  const [open, setOpen] = useState(false);
  const [previewState, setPreviewState] = useState<"idle" | "loading" | "playing">("idle");

  const LINKS = [
    { href: "/", label: "Home", icon: House },
    { href: "/learn", label: "Learn", icon: GraduationCap },
    { href: "/library", label: "Library", icon: BookOpen },
    { href: "/exam", label: "Exam", icon: ClipboardCheck },
    { href: "/sprechen", label: skillLabels.speak, icon: Mic },
    { href: "/hoeren", label: skillLabels.listen, icon: Headphones },
    { href: "/lesen", label: skillLabels.read, icon: BookOpen },
    { href: "/schreiben", label: skillLabels.write, icon: PenLine },
    { href: "/review", label: "Review", icon: RotateCcw },
    { href: "/community", label: "Community", icon: Users },
  ];

  async function previewVoice() {
    if (previewState === "loading") return;
    setPreviewState("loading");
    const language = resolveLanguage();
    try {
      const used = await speakText({
        text: getPreviewSentence(language.code),
        language,
        gender: voiceGender,
        onEnd: () => setPreviewState("idle"),
      });
      if (used === "none") {
        setPreviewState("idle");
      } else {
        setPreviewState("playing");
      }
    } catch {
      setPreviewState("idle");
    }
  }

  return (
    <>
    <header className="sticky top-0 z-30 border-b-2 border-ink bg-ink text-surface">
      <div className="mx-auto flex min-h-[4.25rem] w-full max-w-[1440px] flex-nowrap items-center justify-between gap-3 px-4 py-2.5 sm:px-6 xl:gap-5 lg:px-10">
        <Link href="/" className="flex shrink-0 items-center gap-2.5 rounded-sm" aria-label="Say It Again — home">
          <span className="logo-mark" aria-hidden="true">
            S
          </span>
          <span className="hidden whitespace-nowrap font-display text-lg uppercase tracking-tight text-surface sm:inline xl:text-xl">
            Say It Again
          </span>
        </Link>

        {/* Desktop nav: one single row, never wraps */}
        <nav
          aria-label="Main"
          className="hidden min-[1200px]:flex flex-nowrap items-center gap-0.5 whitespace-nowrap min-[1400px]:gap-1"
        >
          {LINKS.map((link) => {
            const active = link.href === "/" ? pathname === "/" : pathname.startsWith(link.href);
            const Icon = link.icon;
            return (
              <Link
                key={link.href}
                href={link.href}
                aria-current={active ? "page" : undefined}
                className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-[0.25rem] border-2 px-2 py-2 text-[0.68rem] font-bold uppercase tracking-[0.08em] transition-colors min-h-[42px] min-[1400px]:px-2.5 min-[1400px]:text-[0.72rem] ${
                  active
                    ? "border-sun bg-sun text-ink shadow-[3px_3px_0_0_var(--color-coral)]"
                    : "border-transparent text-surface/75 hover:border-surface/60 hover:text-sun"
                }`}
              >
                <Icon className="hidden h-4 w-4 shrink-0 min-[1400px]:inline-block" aria-hidden="true" />
                {link.label}
              </Link>
            );
          })}
        </nav>

        <div className="flex shrink-0 items-center gap-1.5 whitespace-nowrap sm:gap-2">
          {/* Global language picker */}
          <div className="flex items-center gap-1 rounded-[0.25rem] border-2 border-surface/70 bg-surface pl-2 pr-1 text-ink min-h-[44px]">
            <Globe className="h-3.5 w-3.5 shrink-0 text-ink-soft" aria-hidden="true" />
            <select
              aria-label="Target language"
              value={languageCode}
              onChange={(event) => setLanguageCode(event.target.value)}
              className="w-[5.75rem] bg-surface py-1 text-xs font-bold text-ink focus:outline-none sm:w-[7.25rem] xl:w-[8.5rem]"
            >
              {LANGUAGES.map((item) => (
                <option key={item.code} value={item.code}>
                  {item.name}
                </option>
              ))}
              {languageCode === OTHER_LANGUAGE_CODE ? (
                <option value={OTHER_LANGUAGE_CODE}>Other language…</option>
              ) : null}
            </select>
          </div>

          {/* Global voice gender + preview */}
          <div
            role="group"
            aria-label="Assistant voice"
            className="flex items-center rounded-[0.25rem] border-2 border-surface/70 bg-ink p-0.5 min-h-[44px]"
          >
            <button
              type="button"
              aria-label="Female voice"
              aria-pressed={voiceGender === "female"}
              onClick={() => setVoiceGender("female")}
              className={`rounded-[0.2rem] px-2 py-1 text-[11px] font-bold uppercase tracking-[0.04em] transition-colors min-h-[38px] sm:px-2.5 sm:text-xs ${
                voiceGender === "female" ? "bg-sun text-ink" : "text-surface/75 hover:text-sun"
              }`}
            >
              <span aria-hidden="true">F</span>
              <span className="hidden sm:inline" aria-hidden="true">emale</span>
            </button>
            <button
              type="button"
              aria-label="Male voice"
              aria-pressed={voiceGender === "male"}
              onClick={() => setVoiceGender("male")}
              className={`rounded-[0.2rem] px-2 py-1 text-[11px] font-bold uppercase tracking-[0.04em] transition-colors min-h-[38px] sm:px-2.5 sm:text-xs ${
                voiceGender === "male" ? "bg-sun text-ink" : "text-surface/75 hover:text-sun"
              }`}
            >
              <span aria-hidden="true">M</span>
              <span className="hidden sm:inline" aria-hidden="true">ale</span>
            </button>
            <button
              type="button"
              aria-label="Test voice"
              title={previewState === "playing" ? "Playing preview — click to replay" : "Test voice"}
              aria-busy={previewState !== "idle"}
              onClick={() => void previewVoice()}
              disabled={previewState === "loading"}
              className={`ml-0.5 inline-flex items-center justify-center rounded-[0.2rem] px-2.5 transition-colors min-h-[38px] min-w-[38px] ${
                previewState === "playing"
                  ? "bg-sun text-ink"
                  : "text-surface/80 hover:bg-sun hover:text-ink"
              }`}
            >
              {previewState === "loading" ? (
                <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Volume2 className={`h-4 w-4 ${previewState === "playing" ? "animate-pulse" : ""}`} aria-hidden="true" />
              )}
            </button>
          </div>

                    {/* User profile / auth */}
          <button
            type="button"
            onClick={() => auth.openAuth(auth.user ? "profile" : "login")}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[0.25rem] border-2 border-surface/70 bg-surface px-2 py-1 text-xs font-bold text-ink transition-colors hover:border-sun"
            aria-label={auth.user ? "Open profile" : "Log in or sign up"}
          >
            <User className="h-4 w-4" aria-hidden="true" />
            <span className="hidden max-w-[7rem] truncate sm:inline">{auth.user ? auth.user.displayName : "Log in"}</span>
          </button>

          {/* Mobile hamburger */}
          <button
            type="button"
            className="min-[1200px]:hidden inline-flex items-center justify-center rounded-[0.25rem] border-2 border-surface/70 bg-ink p-2 text-surface min-h-[44px] min-w-[44px] transition-colors hover:border-sun hover:text-sun"
            onClick={() => setOpen((v) => !v)}
            aria-label="Toggle menu"
            aria-expanded={open}
          >
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>
      <div className="h-1 bg-sun" aria-hidden="true" />

      {/* Mobile drawer */}
      {open ? (
        <div className="min-[1200px]:hidden border-t-2 border-ink bg-ink">
          <nav aria-label="Mobile" className="mx-auto w-full max-w-[1440px] px-4 py-3 sm:px-6 lg:px-10">
            <div className="grid grid-cols-2 gap-2">
              {LINKS.map((link) => {
                const active = link.href === "/" ? pathname === "/" : pathname.startsWith(link.href);
                const Icon = link.icon;
                return (
                  <Link
                    key={link.href}
                    href={link.href}
                    onClick={() => setOpen(false)}
                    aria-current={active ? "page" : undefined}
                    className={`inline-flex items-center gap-2 rounded-[0.25rem] border-2 px-3 py-2.5 text-xs font-bold uppercase tracking-[0.08em] transition-colors min-h-[44px] ${
                      active
                        ? "border-sun bg-sun text-ink"
                        : "border-surface/30 text-surface/80 hover:border-sun hover:text-sun"
                    }`}
                  >
                    <Icon className="h-4 w-4" aria-hidden="true" />
                    {link.label}
                  </Link>
                );
              })}
            </div>
          </nav>
        </div>
      ) : null}
    </header>
      <AuthModal />
    </>
  );
}
