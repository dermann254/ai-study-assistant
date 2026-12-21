"use client";

import { useMemo } from "react";

interface CvPreviewProps {
  country: { code: string; cv: { style: string; label: string; standard: string } };
  fullName: string;
  furigana: string;
  email: string;
  phone: string;
  city: string;
  nationality: string;
  visaStatus: string;
  noticePeriod: string;
  commute: string;
  summary: string;
  experience: string;
  education: string;
  skills: string;
  languages: string;
  gapNote: string;
  includePhoto: boolean;
  photo: string | null;
  today: string;
  displayHeaders: Record<string, string> | null;
  autoTranslate: boolean;
  displaySummary: string;
  displayExperience: string;
  displayEducation: string;
  displaySkills: string;
  displayLanguages: string;
  displayGapNote: string;
  languageBadges: string[];
  experienceEntries: Array<{ jobTitle: string; company: string; startDate: string; endDate: string; achievements: string }>;
  educationEntries: Array<{ degree: string; institution: string; startDate: string; endDate: string; details: string }>;
}

function formatDateMMYYYY(dateStr: string): string {
  const trimmed = dateStr.trim();
  if (!trimmed) return "";
  if (/^\d{1,2}[\/\-]\d{4}$/.test(trimmed)) return trimmed.replace("-", "/");
  if (/^\d{4}$/.test(trimmed)) return `01/${trimmed}`;
  if (/^(present|now|heute|aktuell)$/i.test(trimmed)) return trimmed;
  return trimmed;
}

export default function CvPreview(props: CvPreviewProps) {
  const {
    country, fullName, furigana, email, phone, city, nationality, visaStatus,
    noticePeriod, commute, summary, experience, education, skills, languages,
    gapNote, includePhoto, photo, today, displayHeaders, autoTranslate,
    displaySummary, displayExperience, displayEducation, displaySkills,
    displayLanguages, displayGapNote, languageBadges, experienceEntries, educationEntries,
  } = props;

  const isJapanese = country.cv.style === "japanese";
  const isGulf = country.cv.style === "gulf";
  const isGerman = country.code === "de";

  const hdr = (key: string, fallback: string) => (displayHeaders?.[key] as string) || fallback;

  // Japanese Rirekisho grid
  if (isJapanese) {
    return (
      <div className="font-serif">
        <div className="flex items-center justify-between border-b-2 border-black pb-3">
          <h1 className="text-3xl font-bold tracking-[0.2em]">履歴書</h1>
          <p className="text-sm">{today.replace(/\//g, "年").replace(/年(\d{2})$/, "月$1日")}</p>
        </div>
        <div className="mt-5 flex items-start justify-between gap-6">
          <div className="flex-1">
            <p className="text-sm">ふりがな：{furigana || "＿＿＿＿＿＿"}</p>
            <p className="mt-1 border-b border-black pb-2 text-2xl font-bold">{fullName || "氏名"}</p>
            <div className="mt-3 grid grid-cols-2 gap-2 text-sm">
              <p>在留資格：{visaStatus || "＿＿＿＿＿＿"}</p>
              <p>通勤時間：{commute || "＿＿＿＿＿＿"}</p>
              <p>電話：{phone || "＿＿＿＿"}</p>
              <p>メール：{email || "＿＿＿＿"}</p>
              <p className="col-span-2">住所：{city || "＿＿＿＿＿＿"}</p>
            </div>
          </div>
          <div className="flex h-32 w-24 shrink-0 items-center justify-center border border-black text-xs text-gray-500">
            {includePhoto && photo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={photo} alt="" className="h-full w-full object-cover" />
            ) : (
              "写真"
            )}
          </div>
        </div>
        {displaySummary && (
          <section className="mt-5">
            <h2 className="border-l-4 border-black pl-2 text-sm font-bold">自己PR</h2>
            <p className="mt-2 whitespace-pre-line text-sm leading-relaxed">{displaySummary}</p>
          </section>
        )}
        {displayExperience && (
          <section className="mt-5">
            <h2 className="border-l-4 border-black pl-2 text-sm font-bold">職務経歴書</h2>
            <p className="mt-2 whitespace-pre-line text-sm leading-relaxed">{displayExperience}</p>
          </section>
        )}
        {displayEducation && (
          <section className="mt-5">
            <h2 className="border-l-4 border-black pl-2 text-sm font-bold">学歴</h2>
            <p className="mt-2 whitespace-pre-line text-sm leading-relaxed">{displayEducation}</p>
          </section>
        )}
        <div className="mt-5 grid gap-5 sm:grid-cols-2">
          {displaySkills && (
            <section>
              <h2 className="border-l-4 border-black pl-2 text-sm font-bold">スキル</h2>
              <p className="mt-2 whitespace-pre-line text-sm leading-relaxed">{skills}</p>
            </section>
          )}
          {displayLanguages && (
            <section>
              <h2 className="border-l-4 border-black pl-2 text-sm font-bold">語学</h2>
              <p className="mt-2 whitespace-pre-line text-sm leading-relaxed">{languages}</p>
            </section>
          )}
        </div>
        <p className="mt-8 text-right text-sm">以上</p>
      </div>
    );
  }

  // German tabular two-column layout with MM/YYYY dates
  if (isGerman) {
    const expHeader = hdr("experience", "Berufserfahrung");
    const eduHeader = hdr("education", "Ausbildung");
    const profileHeader = hdr("profile", "Profil");
    const skillsHeader = hdr("skills", "Kenntnisse");
    const langsHeader = hdr("languages", "Sprachen");
    return (
      <div>
        <div className="flex items-start justify-between border-b-2 border-black pb-4">
          <div>
            <h1 className="text-2xl font-bold uppercase">{fullName || "Your Name"}</h1>
            <p className="mt-1 text-sm">{city}</p>
          </div>
          <div className="text-right text-sm">
            {email && <p>{email}</p>}
            {phone && <p>{phone}</p>}
          </div>
          {includePhoto ? (
            <div className="flex h-24 w-20 shrink-0 items-center justify-center border border-black text-[10px] text-gray-500">
              {photo ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={photo} alt="" className="h-full w-full object-cover" />
              ) : (
                "PHOTO"
              )}
            </div>
          ) : null}
        </div>

        {displaySummary && (
          <section className="mt-4">
            <h2 className="text-xs font-bold uppercase tracking-widest border-b border-black pb-1">{profileHeader}</h2>
            <p className="mt-2 whitespace-pre-line text-sm">{displaySummary}</p>
          </section>
        )}

        {experienceEntries.length > 0 && (
          <section className="mt-4">
            <h2 className="text-xs font-bold uppercase tracking-widest border-b border-black pb-1">{expHeader}</h2>
            <table className="mt-2 w-full text-sm">
              <tbody>
                {experienceEntries.map((entry, idx) => (
                  <tr key={idx} className="border-b border-gray-200">
                    <td className="w-1/4 py-2 pr-4 align-top font-bold text-xs">
                      {formatDateMMYYYY(entry.startDate)} – {formatDateMMYYYY(entry.endDate)}
                    </td>
                    <td className="py-2 align-top">
                      <p className="font-bold">{entry.jobTitle}</p>
                      <p className="text-xs text-gray-600">{entry.company}</p>
                      {entry.achievements && (
                        <ul className="mt-1 list-disc pl-4 text-xs">
                          {entry.achievements.split("\n").filter(Boolean).map((b, i) => (
                            <li key={i}>{b.replace(/^-\s*/, "")}</li>
                          ))}
                        </ul>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        )}

        {educationEntries.length > 0 && (
          <section className="mt-4">
            <h2 className="text-xs font-bold uppercase tracking-widest border-b border-black pb-1">{eduHeader}</h2>
            <table className="mt-2 w-full text-sm">
              <tbody>
                {educationEntries.map((entry, idx) => (
                  <tr key={idx} className="border-b border-gray-200">
                    <td className="w-1/4 py-2 pr-4 align-top font-bold text-xs">
                      {formatDateMMYYYY(entry.startDate)} – {formatDateMMYYYY(entry.endDate)}
                    </td>
                    <td className="py-2 align-top">
                      <p className="font-bold">{entry.degree}</p>
                      <p className="text-xs text-gray-600">{entry.institution}</p>
                      {entry.details && <p className="mt-1 text-xs">{entry.details}</p>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        )}

        {(displaySkills || displayLanguages) && (
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            {displaySkills && (
              <section>
                <h2 className="text-xs font-bold uppercase tracking-widest border-b border-black pb-1">{skillsHeader}</h2>
                <p className="mt-2 whitespace-pre-line text-sm">{displaySkills}</p>
              </section>
            )}
            {displayLanguages && (
              <section>
                <h2 className="text-xs font-bold uppercase tracking-widest border-b border-black pb-1">{langsHeader}</h2>
                {languageBadges.length > 0 ? (
                  <div className="mt-2 flex flex-wrap gap-2">
                    {languageBadges.map((badge) => (
                      <span key={badge} className="border border-black px-2 py-0.5 text-xs font-bold">
                        {badge}
                      </span>
                    ))}
                  </div>
                ) : (
                  <p className="mt-2 whitespace-pre-line text-sm">{displayLanguages}</p>
                )}
              </section>
            )}
          </div>
        )}

        {!isGulf && displayGapNote && (
          <section className="mt-4">
            <h2 className="text-xs font-bold uppercase tracking-widest border-b border-black pb-1">{hdr("gaps", "Berufsbrüche")}</h2>
            <p className="mt-2 whitespace-pre-line text-sm">{displayGapNote}</p>
          </section>
        )}

        {!isGulf ? (
          <p className="mt-8 border-t border-black pt-3 text-sm">
            {city || "City"}, {today} · Unterschrift: ______________________
          </p>
        ) : null}
      </div>
    );
  }

  // European sidebar layout
  const euroProfileHeader = hdr("profile", "Profile");
  const euroExpHeader = hdr("experience", "Work experience");
  const euroEduHeader = hdr("education", "Education");
  const euroSkillsHeader = hdr("skills", "Skills");
  const euroLangsHeader = hdr("languages", "Languages");

  return (
    <div className="flex gap-6">
      {/* Sidebar */}
      <aside className="w-1/3 border-r border-black pr-4">
        <div className="text-center">
          {includePhoto ? (
            <div className="mx-auto flex h-24 w-20 items-center justify-center border border-black text-[10px] text-gray-500">
              {photo ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={photo} alt="" className="h-full w-full object-cover" />
              ) : (
                "PHOTO"
              )}
            </div>
          ) : null}
          <h1 className="mt-3 text-lg font-bold uppercase">{fullName || "Your Name"}</h1>
          <p className="text-xs text-gray-600">{city}</p>
        </div>
        <div className="mt-4 space-y-1 text-xs">
          {email && <p>{email}</p>}
          {phone && <p>{phone}</p>}
        </div>
        {displaySkills && (
          <section className="mt-4">
            <h2 className="text-xs font-bold uppercase tracking-widest border-b border-black pb-1">{euroSkillsHeader}</h2>
            <p className="mt-2 whitespace-pre-line text-xs">{displaySkills}</p>
          </section>
        )}
        {displayLanguages && (
          <section className="mt-4">
            <h2 className="text-xs font-bold uppercase tracking-widest border-b border-black pb-1">{euroLangsHeader}</h2>
            {languageBadges.length > 0 ? (
              <div className="mt-2 flex flex-wrap gap-1">
                {languageBadges.map((badge) => (
                  <span key={badge} className="border border-black px-1.5 py-0.5 text-[10px] font-bold">
                    {badge}
                  </span>
                ))}
              </div>
            ) : (
              <p className="mt-2 whitespace-pre-line text-xs">{displayLanguages}</p>
            )}
          </section>
        )}
      </aside>

      {/* Main content */}
      <main className="flex-1">
        {displaySummary && (
          <section className="mt-2">
            <h2 className="text-xs font-bold uppercase tracking-widest border-b border-black pb-1">{euroProfileHeader}</h2>
            <p className="mt-2 whitespace-pre-line text-sm">{displaySummary}</p>
          </section>
        )}
        {displayExperience && (
          <section className="mt-4">
            <h2 className="text-xs font-bold uppercase tracking-widest border-b border-black pb-1">{euroExpHeader}</h2>
            <p className="mt-2 whitespace-pre-line text-sm">{displayExperience}</p>
          </section>
        )}
        {displayEducation && (
          <section className="mt-4">
            <h2 className="text-xs font-bold uppercase tracking-widest border-b border-black pb-1">{euroEduHeader}</h2>
            <p className="mt-2 whitespace-pre-line text-sm">{displayEducation}</p>
          </section>
        )}
        {!isGulf && displayGapNote && (
          <section className="mt-4">
            <h2 className="text-xs font-bold uppercase tracking-widest border-b border-black pb-1">{hdr("gaps", "Career breaks")}</h2>
            <p className="mt-2 whitespace-pre-line text-sm">{displayGapNote}</p>
          </section>
        )}
        {!isGulf ? (
          <p className="mt-8 border-t border-black pt-3 text-sm">
            {city || "City"}, {today} · Signature: ______________________
          </p>
        ) : (
          <p className="mt-8 border-t border-black pt-3 text-xs text-gray-700">
            {fullName || "Your Name"} · ATS-friendly CV · {country.cv.standard}
          </p>
        )}
      </main>
    </div>
  );
}
