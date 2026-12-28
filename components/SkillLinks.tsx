"use client";

import Link from "next/link";
import { ArrowRight, BookOpen, Headphones, Mic, PenLine } from "lucide-react";
import { useLanguageContext } from "@/lib/language-context";

export function SkillLinks() {
  const { skillLabels } = useLanguageContext();
  const items = [
    {
      href: "/speaking",
      index: "01",
      label: skillLabels.speak,
      english: "Speaking",
      desc: "Speak in a roleplay scene",
      icon: Mic,
      tone: "bg-[var(--brand-primary)] text-[var(--brand-primary-text)]",
    },
    {
      href: "/listening",
      index: "02",
      label: skillLabels.listen,
      english: "Listening",
      desc: "Listen and understand",
      icon: Headphones,
      tone: "bg-[#DC2626] text-[var(--text-primary)]",
    },
    {
      href: "/reading",
      index: "03",
      label: skillLabels.read,
      english: "Reading",
      desc: "Read and understand",
      icon: BookOpen,
      tone: "bg-[var(--accent)] text-[var(--brand-primary-text)]",
    },
    {
      href: "/writing",
      index: "04",
      label: skillLabels.write,
      english: "Writing",
      desc: "Write and get checked",
      icon: PenLine,
      tone: "bg-[var(--brand-primary)] text-[var(--brand-primary-text)]",
    },
  ];

  return (
    <ul className="mt-6 grid gap-4 sm:grid-cols-2 min-[1200px]:grid-cols-4">
      {items.map((item) => {
        const Icon = item.icon;
        return (
          <li key={item.href}>
            <Link
              href={item.href}
              className="card group flex h-full flex-col overflow-hidden p-0 transition-transform hover:-translate-x-1 hover:-translate-y-1 hover:shadow-[8px_8px_0_0_#0b0b0b]"
            >
              <span className={`flex items-center justify-between border-b-2 border-white/10 px-4 py-3 ${item.tone}`}>
                <Icon className="h-6 w-6" aria-hidden="true" />
                <span className="font-display text-2xl leading-none" aria-hidden="true">
                  {item.index}
                </span>
              </span>
              <span className="flex flex-1 flex-col p-4 sm:p-5">
                <span className="font-display text-xl uppercase leading-none tracking-tight">{item.label}</span>
                <span className="mt-1.5 text-[0.62rem] font-bold uppercase tracking-[0.12em] text-[var(--text-secondary)]">
                  {item.english}
                </span>
                <span className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">{item.desc}</span>
                <span className="mt-6 inline-flex items-center gap-1.5 text-[0.68rem] font-bold uppercase tracking-[0.12em]">
                  Open
                  <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" aria-hidden="true" />
                </span>
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
