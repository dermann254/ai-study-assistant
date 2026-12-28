"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronDown, Globe, House, Menu, User, Users, Volume2, X } from "lucide-react";
import { useLanguageContext } from "@/lib/language-context";
import { JaVoiceStyleToggle } from "@/components/JaVoiceStyleToggle";
import { useAuth } from "@/components/AuthProvider";
import { getLanguageFlag, getPreviewSentence, LANGUAGES, PRIMARY_LANGUAGES } from "@/lib/languages";
import { playNativeSpeech } from "@/lib/speak";

interface NavItem {
  href: string;
  label: string;
}

interface NavGroup {
  id: string;
  label: string;
  items: NavItem[];
}

const SUPPORTED_LANGUAGES = PRIMARY_LANGUAGES
  .map((code) => LANGUAGES.find((language) => language.code === code))
  .filter((item): item is (typeof LANGUAGES)[number] => Boolean(item));

// Native sample phrases for the top navbar voice preview (all 7 languages)
const NAVBAR_SAMPLE_PHRASES: Record<string, string> = {
  it: "Ciao! Come stai oggi? Parliamo insieme in italiano.",
  de: "Hallo! Wie geht's dir heute? Lass uns zusammen Deutsch sprechen.",
  fr: "Salut ! Comment ça va aujourd'hui ? Parlons ensemble en français.",
  es: "¡Hola! ¿Cómo estás hoy? Hablemos juntos en español.",
  pt: "Olá! Tudo bem com você hoje? Vamos praticar português juntos.",
  ja: "こんにちは！今日も一緒に日本語を楽しく練習しようね！",
  ar: "مرحباً! كيف حالك اليوم؟ هيا نتحدث باللغة العربية معاً.",
};

export function SiteHeader() {
  const pathname = usePathname();
  const { languageCode, setLanguageCode, targetConfig, voiceGender, setVoiceGender, jaVoiceStyle, resolveLanguage } = useLanguageContext();
  const auth = useAuth();
  const [open, setOpen] = useState(false);
  const [openMenu, setOpenMenu] = useState<string | null>(null);
  const [langOpen, setLangOpen] = useState(false);
  const [voicePlaying, setVoicePlaying] = useState(false);
  const navRef = useRef<HTMLElement>(null);

  useEffect(() => {
    function onPointerDown(event: MouseEvent) {
      if (navRef.current && !navRef.current.contains(event.target as Node)) {
        setOpenMenu(null);
        setLangOpen(false);
      }
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpenMenu(null);
        setLangOpen(false);
      }
    }
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, []);

  useEffect(() => {
    queueMicrotask(() => {
      setOpen(false);
      setOpenMenu(null);
      setLangOpen(false);
    });
  }, [pathname]);

  const primaryCountry = targetConfig.targetCountries[0];
  const countryName = primaryCountry?.name ?? targetConfig.regionLabel;
  const regionLabel = targetConfig.regionLabel || countryName;
  const skills = targetConfig.skills;

  const groups: NavGroup[] = [
    {
      id: "learn",
      label: "Learn",
      items: [
        { href: "/learn", label: "Courses" },
        { href: "/dictionary", label: "Dictionary" },
        { href: "/library", label: "PDF Library" },
        { href: "/roadmap", label: "Roadmap" },
        { href: "/cheat-sheets", label: "Cheat Sheets" },
        { href: "/progress", label: "Progress" },
        { href: "/videos", label: "Videos & Immersion" },
        { href: "/listen", label: "Live Radio & Podcasts" },
      ],
    },
    {
      id: "exam",
      label: "Exam & Practice",
      items: [
        { href: "/level-test", label: "Level Test" },
        { href: "/mock-exam", label: "Mock Exams" },
        { href: "/listening", label: `Listening · ${skills.listen.localized}` },
        { href: "/reading", label: `Reading · ${skills.read.localized}` },
        { href: "/writing", label: `Writing · ${skills.write.localized}` },
        { href: "/speaking", label: `Speaking · ${skills.speak.localized}` },
        { href: "/review", label: "Review" },
        { href: "/book-exam", label: "Book Official Exam" },
      ],
    },
    {
      id: "tools",
      label: "Life & Career Tools",
      items: [
        { href: "/tools/grade-converter", label: `Grade converter (${regionLabel})` },
        { href: "/tools/blocked-account", label: `Proof of funds (${countryName})` },
        { href: "/tools/net-salary", label: `Net salary (${countryName})` },
        { href: "/tools/cv-builder", label: `CV builder (${countryName})` },
        { href: "/tools", label: "All tools" },
      ],
    },
  ];

  function isActive(href: string): boolean {
    return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
  }

  function groupActive(group: NavGroup): boolean {
    return group.items.some((item) => isActive(item.href));
  }

  const linkBase =
    "inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-[0.25rem] border-2 px-2.5 py-2 text-[0.68rem] font-bold uppercase tracking-[0.06em] transition-all duration-200 min-h-[42px] xl:text-[0.72rem] hover:scale-105 hover:shadow-[0_0_12px_rgba(255,214,10,0.3)]";
  const linkIdle = "border-transparent text-[var(--text-secondary)] hover:border-white/10/60 hover:text-[var(--accent-text)]";
  const linkActive = "border-[var(--accent)] bg-[var(--accent)] text-[var(--brand-primary-text)] shadow-[3px_3px_0_0_var(--bg-base)]";

  const voiceControls = (
    <div
      role="group"
      aria-label="Assistant voice"
      className="flex items-center rounded-[0.25rem] border-2 border-white/10/30 bg-white/5 backdrop-blur-lg p-0.5 text-[var(--text-primary)]"
    >
      <button
        type="button"
        aria-label="Female voice"
        aria-pressed={voiceGender === "female"}
        onClick={(e) => {
          e.stopPropagation();
          setVoiceGender("female");
          const language = resolveLanguage();
          playNativeSpeech({
            text: NAVBAR_SAMPLE_PHRASES[language.code] ?? getPreviewSentence(language.code),
            languageCode: language.code,
            voiceGender: "female",
            jaVoiceStyle,
          });
        }}
        className={`min-h-[36px] rounded-[0.2rem] px-2.5 py-1 text-[11px] font-bold uppercase tracking-[0.04em] transition-colors ${
          voiceGender === "female"
            ? "bg-[var(--accent)] text-[var(--brand-primary-text)]"
            : "text-[var(--text-secondary)] hover:text-[var(--accent-text)]"
        }`}
      >
        Female
      </button>
      <button
        type="button"
        aria-label="Male voice"
        aria-pressed={voiceGender === "male"}
        onClick={(e) => {
          e.stopPropagation();
          setVoiceGender("male");
          const language = resolveLanguage();
          playNativeSpeech({
            text: NAVBAR_SAMPLE_PHRASES[language.code] ?? getPreviewSentence(language.code),
            languageCode: language.code,
            voiceGender: "male",
            jaVoiceStyle,
          });
        }}
        className={`min-h-[36px] rounded-[0.2rem] px-2.5 py-1 text-[11px] font-bold uppercase tracking-[0.04em] transition-colors ${
          voiceGender === "male"
            ? "bg-[var(--accent)] text-[var(--brand-primary-text)]"
            : "text-[var(--text-secondary)] hover:text-[var(--accent-text)]"
        }`}
      >
        Male
      </button>
      <JaVoiceStyleToggle />
      <button
        type="button"
        aria-label="Test voice"
        aria-busy={voicePlaying}
        onClick={(e) => {
          e.stopPropagation();
          const language = resolveLanguage();
          setVoicePlaying(true);
          playNativeSpeech({
            text: NAVBAR_SAMPLE_PHRASES[language.code] ?? getPreviewSentence(language.code),
            languageCode: language.code,
            voiceGender,
            jaVoiceStyle,
          }).finally(() => setVoicePlaying(false));
        }}
        className="ml-0.5 inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-[0.2rem] px-2.5 text-[var(--text-secondary)] transition-colors hover:bg-[var(--accent)] hover:text-[var(--brand-primary-text)]"
      >
        {voicePlaying ? (
          <Volume2 className="h-4 w-4 animate-pulse" aria-hidden="true" />
        ) : (
          <Volume2 className="h-4 w-4" aria-hidden="true" />
        )}
      </button>
    </div>
  );

  return (
    <header ref={navRef} className="sticky top-0 z-50 border-b-2 border-white/10 bg-white/5 backdrop-blur-lg text-[var(--text-primary)] shadow-[0_4px_30px_rgba(0,0,0,0.3)] transition-all duration-300">
      <div className="mx-auto flex min-h-[4.25rem] w-full max-w-7xl items-center justify-between gap-4 px-4 py-2.5">
        {/* Left slot: brand + target language switcher pill */}
        <div className="flex shrink-0 items-center gap-2">
          <Link href="/" className="flex shrink-0 items-center gap-2 rounded-sm" aria-label="Say It Again — home">
            <span className="logo-mark relative" aria-hidden="true">
              S
              <span className="absolute inset-0 rounded-full bg-[var(--accent)] opacity-20 blur-md animate-pulse" />
            </span>
            <span className="whitespace-nowrap font-display text-sm uppercase tracking-tight text-[var(--text-primary)] lg:text-base xl:text-lg">
              Say It Again
            </span>
          </Link>

          <div className="relative hidden sm:block">
            <button
              type="button"
              onClick={() => {
                setLangOpen((v) => !v);
                setOpenMenu(null);
              }}
              aria-label={`Target language: ${targetConfig.name}`}
              aria-expanded={langOpen}
              className="inline-flex min-h-[42px] max-w-[12rem] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-[0.25rem] border-2 border-white/10/60 bg-white/5 px-2.5 py-1.5 text-xs font-bold text-[var(--text-primary)] transition-colors hover:border-[var(--accent)]"
            >
              <span aria-hidden="true">{targetConfig.flag}</span>
              <span className="truncate">{targetConfig.name}</span>
              <ChevronDown className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            </button>

            {langOpen ? (
              <div className="absolute left-0 top-[calc(100%+0.4rem)] z-50 w-72 rounded-[0.35rem] border border-white/15 bg-zinc-950/85 backdrop-blur-2xl p-3 text-[var(--text-primary)] shadow-[0_20px_50px_rgba(0,0,0,0.85)]">
                <p className="text-[0.65rem] font-bold uppercase tracking-[0.12em] text-[var(--text-secondary)]">Target language</p>
                <div className="mt-2 grid grid-cols-2 gap-1.5">
                  {SUPPORTED_LANGUAGES.map((item) => {
                    const active = item.code === languageCode;
                    const flag = getLanguageFlag(item.code);
                    return (
                      <button
                        key={item.code}
                        type="button"
                        onClick={() => {
                          setLanguageCode(item.code);
                          setLangOpen(false);
                        }}
                        aria-pressed={active}
                        className={`flex items-center gap-1.5 rounded-[0.25rem] border-2 px-2 py-1.5 text-left text-xs font-bold transition-colors ${
                          active
                            ? "border-[var(--accent)] bg-[var(--accent)] text-[var(--brand-primary-text)]"
                            : "border-white/10/40 hover:border-white/10"
                        }`}
                      >
                        <span aria-hidden="true">{flag}</span>
                        <span className="truncate">{item.name}</span>
                      </button>
                    );
                  })}
                </div>
                <div className="mt-3 flex items-center justify-between gap-2 border-t-2 border-white/10/15 pt-3">
                  <span className="flex items-center gap-1 text-[0.65rem] font-bold uppercase tracking-[0.1em] text-[var(--text-secondary)]">
                    <Globe className="h-3.5 w-3.5" aria-hidden="true" /> Voice
                  </span>
                  {voiceControls}
                </div>
              </div>
            ) : null}
          </div>
        </div>

        {/* Center slot: five language-agnostic desktop menus */}
        <nav aria-label="Main" className="hidden min-w-0 flex-1 items-center justify-center gap-6 whitespace-nowrap min-[1180px]:flex">
          <Link href="/" aria-current={pathname === "/" ? "page" : undefined} className={`${linkBase} ${pathname === "/" ? linkActive : linkIdle}`}>
            <House className="h-4 w-4 shrink-0" aria-hidden="true" /> Home
          </Link>

          {groups.map((group) => {
            const active = groupActive(group);
            const isOpen = openMenu === group.id;
            return (
              <div key={group.id} className="relative">
                <button
                  type="button"
                  aria-expanded={isOpen}
                  aria-haspopup="menu"
                  onClick={() => {
                    setOpenMenu(isOpen ? null : group.id);
                    setLangOpen(false);
                  }}
                  className={`${linkBase} ${active || isOpen ? linkActive : linkIdle}`}
                >
                  {group.label}
                  <ChevronDown className={`h-3.5 w-3.5 shrink-0 transition-transform ${isOpen ? "rotate-180" : ""}`} aria-hidden="true" />
                </button>
                {isOpen ? (
                  <div
                    role="menu"
                    className={`absolute top-[calc(100%+0.4rem)] z-50 w-72 rounded-[0.35rem] border border-white/15 bg-zinc-950/85 backdrop-blur-2xl p-1.5 text-[var(--text-primary)] shadow-[0_20px_50px_rgba(0,0,0,0.85)] ${
                      group.id === "tools" ? "right-0" : "left-1/2 -translate-x-1/2"
                    }`}
                  >
                    {group.items.map((item) => (
                      <Link
                        key={item.href}
                        href={item.href}
                        role="menuitem"
                        onClick={() => setOpenMenu(null)}
                        className={`block whitespace-nowrap rounded-[0.25rem] px-3 py-2 text-xs font-bold transition-colors ${
                          isActive(item.href)
                            ? "bg-[var(--accent)] text-[var(--brand-primary-text)]"
                            : "text-[var(--text-primary)] hover:bg-[var(--brand-accent-soft)] hover:text-[var(--brand-soft-text)]"
                        }`}
                      >
                        {item.label}
                      </Link>
                    ))}
                  </div>
                ) : null}
              </div>
            );
          })}

          <Link href="/community" aria-current={isActive("/community") ? "page" : undefined} className={`${linkBase} ${isActive("/community") ? linkActive : linkIdle}`}>
            <Users className="h-4 w-4 shrink-0" aria-hidden="true" /> Community
          </Link>
        </nav>

        {/* Right slot: auth CTA pinned */}
        <div className="ml-auto flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={() => auth.openAuth(auth.user ? "profile" : "login")}
            className="inline-flex min-h-[44px] items-center gap-1.5 whitespace-nowrap rounded-[0.25rem] border-2 border-white/10/70 bg-white/5 px-3 py-1 text-xs font-bold text-[var(--text-primary)] transition-colors hover:border-[var(--accent)]"
            aria-label={auth.user ? "Open profile" : "Log in or sign up"}
          >
            <User className="h-4 w-4" aria-hidden="true" />
            <span className="hidden max-w-[7rem] truncate sm:inline">{auth.user ? auth.user.displayName : "Log in"}</span>
          </button>

          <button
            type="button"
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-[0.25rem] border-2 border-white/10/70 bg-white/5 backdrop-blur-lg p-2 text-[var(--text-primary)] transition-colors hover:border-[var(--accent)] hover:text-[var(--accent-text)] min-[1180px]:hidden"
            onClick={() => setOpen((v) => !v)}
            aria-label="Toggle menu"
            aria-expanded={open}
          >
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>
      <div className="h-1 bg-[var(--accent)] relative overflow-hidden" aria-hidden="true">
        <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/40 to-transparent animate-[shimmer_2s_ease-in-out_infinite]" />
      </div>

      {/* Mobile drawer */}
      {open ? (
        <div className="border-t-2 border-white/10 bg-zinc-950/85 backdrop-blur-xl min-[1180px]:hidden">
          <nav aria-label="Mobile" className="mx-auto max-h-[75vh] w-full max-w-7xl space-y-4 overflow-y-auto px-4 py-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <label className="flex min-w-0 items-center gap-2 text-xs font-bold uppercase tracking-[0.1em] text-[var(--accent-text)]">
                <Globe className="h-4 w-4 shrink-0" aria-hidden="true" />
                <select
                  aria-label="Target language"
                  value={languageCode}
                  onChange={(event) => setLanguageCode(event.target.value)}
                  className="min-h-[42px] max-w-[10.5rem] rounded-[0.25rem] border-2 border-white/10/60 bg-white/5 px-2 py-2 text-xs font-bold text-[var(--text-primary)]"
                >
                  {SUPPORTED_LANGUAGES.map((item) => (
                    <option key={item.code} value={item.code}>
                      {getLanguageFlag(item.code)} {item.name}
                    </option>
                  ))}
                </select>
              </label>
              {voiceControls}
            </div>

            <Link
              href="/"
              onClick={() => setOpen(false)}
              className={`flex min-h-[44px] items-center gap-2 rounded-[0.25rem] border-2 px-3 py-2.5 text-xs font-bold uppercase tracking-[0.08em] ${
                pathname === "/" ? "border-[var(--accent)] bg-[var(--accent)] text-[var(--brand-primary-text)]" : "border-white/10/30 text-[var(--text-secondary)]"
              }`}
            >
              <House className="h-4 w-4" aria-hidden="true" /> Home
            </Link>

            {groups.map((group) => (
              <details key={group.id} className="rounded-[0.25rem] border-2 border-white/10/30" open={groupActive(group) || undefined}>
                <summary className="flex cursor-pointer items-center justify-between px-3 py-3 text-xs font-bold uppercase tracking-[0.08em] text-[var(--text-primary)]">
                  {group.label}
                  <ChevronDown className="h-4 w-4" aria-hidden="true" />
                </summary>
                <div className="grid gap-1.5 border-t-2 border-white/10/20 p-2">
                  {group.items.map((item) => (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setOpen(false)}
                      aria-current={isActive(item.href) ? "page" : undefined}
                      className={`flex min-h-[44px] items-center rounded-[0.25rem] border-2 px-3 py-2.5 text-xs font-bold ${
                        isActive(item.href)
                          ? "border-[var(--accent)] bg-[var(--accent)] text-[var(--brand-primary-text)]"
                          : "border-white/10/20 text-[var(--text-secondary)] hover:border-[var(--accent)] hover:text-[var(--accent-text)]"
                      }`}
                    >
                      {item.label}
                    </Link>
                  ))}
                </div>
              </details>
            ))}

            <Link
              href="/community"
              onClick={() => setOpen(false)}
              className={`flex min-h-[44px] items-center gap-2 rounded-[0.25rem] border-2 px-3 py-2.5 text-xs font-bold uppercase tracking-[0.08em] ${
                isActive("/community") ? "border-[var(--accent)] bg-[var(--accent)] text-[var(--brand-primary-text)]" : "border-white/10/30 text-[var(--text-secondary)]"
              }`}
            >
              <Users className="h-4 w-4" aria-hidden="true" /> Community
            </Link>

            <button
              type="button"
              onClick={() => {
                setOpen(false);
                auth.openAuth(auth.user ? "profile" : "login");
              }}
              className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-[0.25rem] border-2 border-white/10/60 bg-white/5 px-3 py-2.5 text-xs font-bold text-[var(--text-primary)]"
            >
              <User className="h-4 w-4" aria-hidden="true" />
              {auth.user ? auth.user.displayName : "Log in or sign up"}
            </button>
          </nav>
        </div>
      ) : null}
    </header>
  );
}