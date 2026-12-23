"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronDown, Globe, House, LoaderCircle, Menu, User, Users, Volume2, X } from "lucide-react";
import { useLanguageContext } from "@/lib/language-context";
import { JaVoiceStyleToggle } from "@/components/JaVoiceStyleToggle";
import { useAuth } from "@/components/AuthProvider";
import { AuthModal } from "@/components/AuthModal";
import { getLanguageFlag, getPreviewSentence, LANGUAGES, PRIMARY_LANGUAGES } from "@/lib/languages";
import { speakText } from "@/lib/speech-client";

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

export function SiteHeader() {
  const pathname = usePathname();
  const { languageCode, setLanguageCode, targetConfig, voiceGender, setVoiceGender, jaVoiceStyle, resolveLanguage } = useLanguageContext();
  const auth = useAuth();
  const [open, setOpen] = useState(false);
  const [openMenu, setOpenMenu] = useState<string | null>(null);
  const [langOpen, setLangOpen] = useState(false);
  const [previewState, setPreviewState] = useState<"idle" | "loading" | "playing">("idle");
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
    setOpen(false);
    setOpenMenu(null);
    setLangOpen(false);
  }, [pathname]);

  async function previewVoice() {
    if (previewState === "loading") return;
    setPreviewState("loading");
    const language = resolveLanguage();
    try {
      const used = await speakText({
        text: getPreviewSentence(language.code),
        language,
        gender: voiceGender,
        jaVoiceStyle,
        onEnd: () => setPreviewState("idle"),
      });
      if (used === "none") setPreviewState("idle");
      else setPreviewState("playing");
    } catch {
      setPreviewState("idle");
    }
  }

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
        { href: "/library", label: "PDF Library" },
        { href: "/roadmap", label: "Roadmap" },
        { href: "/cheat-sheets", label: "Cheat Sheets" },
        { href: "/progress", label: "Progress" },
      ],
    },
    {
      id: "exam",
      label: "Exam & Practice",
      items: [
        { href: "/level-test", label: "Level Test" },
        { href: "/mock-exam", label: "Mock Exams" },
        { href: "/hoeren", label: `Listening · ${skills.listen.localized}` },
        { href: "/lesen", label: `Reading · ${skills.read.localized}` },
        { href: "/schreiben", label: `Writing · ${skills.write.localized}` },
        { href: "/sprechen", label: `Speaking · ${skills.speak.localized}` },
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
    "inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-[0.25rem] border-2 px-2.5 py-2 text-[0.68rem] font-bold uppercase tracking-[0.06em] transition-colors min-h-[42px] xl:text-[0.72rem]";
  const linkIdle = "border-transparent text-surface/75 hover:border-surface/60 hover:text-[var(--brand-primary)]";
  const linkActive = "border-[var(--brand-border)] bg-[var(--brand-primary)] text-[var(--brand-primary-text)] shadow-[3px_3px_0_0_var(--color-coral)]";

  const voiceControls = (
    <div
      role="group"
      aria-label="Assistant voice"
      className="flex items-center rounded-[0.25rem] border-2 border-surface/30 bg-ink p-0.5 text-surface"
    >
      <button
        type="button"
        aria-label="Female voice"
        aria-pressed={voiceGender === "female"}
        onClick={() => setVoiceGender("female")}
        className={`min-h-[36px] rounded-[0.2rem] px-2.5 py-1 text-[11px] font-bold uppercase tracking-[0.04em] transition-colors ${
          voiceGender === "female" ? "bg-[var(--brand-primary)] text-[var(--brand-primary-text)]" : "text-surface/75 hover:text-[var(--brand-primary)]"
        }`}
      >
        Female
      </button>
      <button
        type="button"
        aria-label="Male voice"
        aria-pressed={voiceGender === "male"}
        onClick={() => setVoiceGender("male")}
        className={`min-h-[36px] rounded-[0.2rem] px-2.5 py-1 text-[11px] font-bold uppercase tracking-[0.04em] transition-colors ${
          voiceGender === "male" ? "bg-[var(--brand-primary)] text-[var(--brand-primary-text)]" : "text-surface/75 hover:text-[var(--brand-primary)]"
        }`}
      >
        Male
      </button>
      <JaVoiceStyleToggle />
      <button
        type="button"
        aria-label="Test voice"
        aria-busy={previewState !== "idle"}
        onClick={() => void previewVoice()}
        disabled={previewState === "loading"}
        className="ml-0.5 inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-[0.2rem] px-2.5 text-surface/80 transition-colors hover:bg-[var(--brand-primary)] hover:text-[var(--brand-primary-text)]"
      >
        {previewState === "loading" ? (
          <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" />
        ) : (
          <Volume2 className="h-4 w-4" aria-hidden="true" />
        )}
      </button>
    </div>
  );

  return (
    <>
      <header ref={navRef} className="sticky top-0 z-50 border-b-2 border-ink bg-ink text-surface">
        <div className="mx-auto flex min-h-[4.25rem] w-full max-w-7xl items-center justify-between gap-4 px-4 py-2.5">
          {/* Left slot: brand + target language switcher pill */}
          <div className="flex shrink-0 items-center gap-2">
            <Link href="/" className="flex shrink-0 items-center gap-2 rounded-sm" aria-label="Say It Again — home">
              <span className="logo-mark" aria-hidden="true">
                S
              </span>
              <span className="hidden whitespace-nowrap font-display text-base uppercase tracking-tight text-surface xl:inline xl:text-lg">
                Say It Again
              </span>
            </Link>

            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setLangOpen((v) => !v);
                  setOpenMenu(null);
                }}
                aria-label={`Target language: ${targetConfig.name}`}
                aria-expanded={langOpen}
                className="inline-flex min-h-[42px] max-w-[8.5rem] items-center gap-1.5 rounded-[0.25rem] border-2 border-surface/60 bg-surface px-2.5 py-1.5 text-xs font-bold text-ink transition-colors hover:border-[var(--brand-border)] sm:max-w-[10.5rem]"
              >
                <span aria-hidden="true">{targetConfig.flag}</span>
                <span className="truncate">{targetConfig.name}</span>
                <ChevronDown className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              </button>

              {langOpen ? (
                <div className="absolute left-0 top-[calc(100%+0.4rem)] z-50 w-72 rounded-[0.35rem] border-2 border-ink bg-surface p-3 text-ink shadow-hard">
                  <p className="text-[0.65rem] font-bold uppercase tracking-[0.12em] text-ink-soft">Target language</p>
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
                            active ? "border-[var(--brand-border)] bg-[var(--brand-primary)] text-[var(--brand-primary-text)]" : "border-surface/40 hover:border-ink"
                          }`}
                        >
                          <span aria-hidden="true">{flag}</span>
                          <span className="truncate">{item.name}</span>
                        </button>
                      );
                    })}
                  </div>
                  <div className="mt-3 flex items-center justify-between gap-2 border-t-2 border-ink/15 pt-3">
                    <span className="flex items-center gap-1 text-[0.65rem] font-bold uppercase tracking-[0.1em] text-ink-soft">
                      <Globe className="h-3.5 w-3.5" aria-hidden="true" />
                      Voice
                    </span>
                    {voiceControls}
                  </div>
                </div>
              ) : null}
            </div>
          </div>

          {/* Center slot: five language-agnostic desktop menus */}
          <nav aria-label="Main" className="hidden min-w-0 flex-1 items-center justify-center gap-6 whitespace-nowrap lg:flex">
            <Link href="/" aria-current={pathname === "/" ? "page" : undefined} className={`${linkBase} ${pathname === "/" ? linkActive : linkIdle}`}>
              <House className="h-4 w-4 shrink-0" aria-hidden="true" />
              Home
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
                      className={`absolute top-[calc(100%+0.4rem)] z-50 w-72 rounded-[0.35rem] border-2 border-ink bg-surface p-1.5 text-ink shadow-hard ${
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
                            isActive(item.href) ? "bg-[var(--brand-primary)] text-[var(--brand-primary-text)]" : "text-ink hover:bg-[var(--brand-primary)]/40"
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
              <Users className="h-4 w-4 shrink-0" aria-hidden="true" />
              Community
            </Link>
          </nav>

          {/* Right slot: auth CTA pinned */}
          <div className="ml-auto flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => auth.openAuth(auth.user ? "profile" : "login")}
              className="inline-flex min-h-[44px] items-center gap-1.5 whitespace-nowrap rounded-[0.25rem] border-2 border-surface/70 bg-surface px-3 py-1 text-xs font-bold text-ink transition-colors hover:border-[var(--brand-border)]"
              aria-label={auth.user ? "Open profile" : "Log in or sign up"}
            >
              <User className="h-4 w-4" aria-hidden="true" />
              <span className="hidden max-w-[7rem] truncate sm:inline">{auth.user ? auth.user.displayName : "Log in"}</span>
            </button>

            <button
              type="button"
              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-[0.25rem] border-2 border-surface/70 bg-ink p-2 text-surface transition-colors hover:border-[var(--brand-border)] hover:text-[var(--brand-primary)] lg:hidden"
              onClick={() => setOpen((v) => !v)}
              aria-label="Toggle menu"
              aria-expanded={open}
            >
              {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>
        <div className="h-1 bg-[var(--brand-primary)]" aria-hidden="true" />

        {/* Mobile drawer */}
        {open ? (
          <div className="border-t-2 border-ink bg-ink lg:hidden">
            <nav aria-label="Mobile" className="mx-auto max-h-[75vh] w-full max-w-7xl space-y-4 overflow-y-auto px-4 py-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <label className="flex min-w-0 items-center gap-2 text-xs font-bold uppercase tracking-[0.1em] text-[var(--brand-primary)]">
                  <Globe className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <select
                    aria-label="Target language"
                    value={languageCode}
                    onChange={(event) => setLanguageCode(event.target.value)}
                    className="min-h-[42px] max-w-[10.5rem] rounded-[0.25rem] border-2 border-surface/60 bg-surface px-2 py-2 text-xs font-bold text-ink"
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
                  pathname === "/" ? "border-[var(--brand-border)] bg-[var(--brand-primary)] text-[var(--brand-primary-text)]" : "border-surface/30 text-surface/80"
                }`}
              >
                <House className="h-4 w-4" aria-hidden="true" />
                Home
              </Link>

              {groups.map((group) => (
                <details key={group.id} className="rounded-[0.25rem] border-2 border-surface/30" open={groupActive(group) || undefined}>
                  <summary className="flex cursor-pointer items-center justify-between px-3 py-3 text-xs font-bold uppercase tracking-[0.08em] text-surface">
                    {group.label}
                    <ChevronDown className="h-4 w-4" aria-hidden="true" />
                  </summary>
                  <div className="grid gap-1.5 border-t-2 border-surface/20 p-2">
                    {group.items.map((item) => (
                      <Link
                        key={item.href}
                        href={item.href}
                        onClick={() => setOpen(false)}
                        aria-current={isActive(item.href) ? "page" : undefined}
                        className={`flex min-h-[44px] items-center rounded-[0.25rem] border-2 px-3 py-2.5 text-xs font-bold ${
                          isActive(item.href)
                            ? "border-[var(--brand-border)] bg-[var(--brand-primary)] text-[var(--brand-primary-text)]"
                            : "border-surface/20 text-surface/80 hover:border-[var(--brand-border)] hover:text-[var(--brand-primary)]"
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
                  isActive("/community") ? "border-[var(--brand-border)] bg-[var(--brand-primary)] text-[var(--brand-primary-text)]" : "border-surface/30 text-surface/80"
                }`}
              >
                <Users className="h-4 w-4" aria-hidden="true" />
                Community
              </Link>

              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  auth.openAuth(auth.user ? "profile" : "login");
                }}
                className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-[0.25rem] border-2 border-surface/60 bg-surface px-3 py-2.5 text-xs font-bold text-ink"
              >
                <User className="h-4 w-4" aria-hidden="true" />
                {auth.user ? auth.user.displayName : "Log in or sign up"}
              </button>
            </nav>
          </div>
        ) : null}
      </header>
      <AuthModal />
    </>
  );
}
