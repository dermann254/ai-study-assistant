"use client";

import Link from "next/link";
import { ArrowRight, BookOpen, Headphones, Mic, PenLine } from "lucide-react";
import { useLanguageContext } from "@/lib/language-context";
import { getSkillLabels } from "@/lib/languages";

export function SkillLinks() {
  const { skillLabels } = useLanguageContext();
  const lang = useLanguageContext().languageCode;
  const labels = getSkillLabels(lang);

  const items = [
    { href: "/speaking", index: "01", label: labels.speak, english: "Speaking", desc: "Speak in a roleplay scene", icon: Mic },
    { href: "/listening", index: "02", label: labels.listen, english: "Listening", desc: "Listen and understand", icon: Headphones },
    { href: "/reading", index: "03", label: labels.read, english: "Reading", desc: "Read and understand", icon: BookOpen },
    { href: "/writing", index: "04", label: labels.write, english: "Writing", desc: "Write and get checked", icon: PenLine },
  ];

  return (
    <ul className="mt-6 grid gap-4 sm:grid-cols-2 min-[1200px]:grid-cols-4">
      {items.map((item) => {
        const Icon = item.icon;
        return (
          <li key={item.href}>
            <Link
              href={item.href}
              className="group flex h-full flex-col rounded-2xl border border-white/15 bg-zinc-900/50 p-6 backdrop-blur-xl transition-all duration-200 hover:-translate-y-1 hover:border-[var(--accent-primary)]/60"
            >
              <div className="flex items-start justify-between">
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--accent-primary)]/30 bg-[var(--accent-primary)]/15 text-[var(--accent-primary)]">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <span className="font-mono text-sm text-white/40">{item.index}</span>
              </div>
              <h3 className="mt-4 font-display text-xl uppercase leading-none tracking-tight">{item.label}</h3>
              <p className="mt-1.5 text-[0.62rem] font-bold uppercase tracking-[0.12em] text-[var(--text-secondary)]">
                {item.english}
              </p>
              <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">{item.desc}</p>
              <span className="mt-6 inline-flex items-center gap-1.5 text-[0.68rem] font-bold uppercase tracking-[0.12em] text-[var(--accent-primary)]">
                OPEN →
                <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" aria-hidden="true" />
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}