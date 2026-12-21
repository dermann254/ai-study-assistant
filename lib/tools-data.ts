export type GradeScale =
  | "german"
  | "austrian"
  | "swiss"
  | "french"
  | "spanish"
  | "portuguese"
  | "brazilian"
  | "italian"
  | "japan"
  | "gpa"
  | "percent";

export interface RelocationRow {
  id: string;
  label: string;
  amount: number;
}

export interface SalaryOption {
  value: string;
  label: string;
  factor?: number;
}

export type SalaryModel = "de" | "fr" | "it" | "es" | "pt" | "ja" | "ae" | "flat";

export interface SalaryBreakdown {
  grossMonthly: number;
  netMonthly: number;
  netAnnual: number;
  effectiveRate: number;
  incomeTax: number;
  social: number;
  other: number;
  note?: string;
}

export type CvStyle = "european" | "japanese" | "gulf";

export interface CountryToolConfig {
  code: string;
  name: string;
  flag: string;
  currency: string;
  currencySymbol: string;
  grade: {
    scaleName: string;
    passMark: string;
    description: string;
    scale: GradeScale;
    resultLabel: string;
  };
  proofOfFunds: {
    label: string;
    monthly: number;
    months: number;
    note: string;
  };
  relocation: {
    intro: string;
    rows: RelocationRow[];
  };
  salary: {
    label: string;
    model: SalaryModel;
    taxLabel: string;
    socialLabel: string;
    note: string;
    optionLabel?: string;
    options?: SalaryOption[];
    incomeTaxRate?: number;
    socialRate?: number;
  };
  cv: {
    style: CvStyle;
    standard: string;
    label: string;
    showPhoto: boolean;
    notes: string[];
    aiRules: string[];
  };
}

function budget(
  rentDeposit: number,
  rent: number,
  food: number,
  transport: number,
  insurance: number,
  phone: number,
  visa: number,
  misc: number,
): RelocationRow[] {
  return [
    { id: "deposit", label: "Rent deposit / key money", amount: rentDeposit },
    { id: "rent", label: "First-month rent", amount: rent },
    { id: "food", label: "Food & groceries", amount: food },
    { id: "transport", label: "Transport & local travel", amount: transport },
    { id: "insurance", label: "Health insurance", amount: insurance },
    { id: "phone", label: "Phone & internet", amount: phone },
    { id: "visa", label: "Visa / residence permit fee", amount: visa },
    { id: "misc", label: "Miscellaneous & setup", amount: misc },
  ];
}

export const COUNTRY_TOOLS: Record<string, CountryToolConfig> = {
  de: {
    code: "de",
    name: "Germany",
    flag: "🇩🇪",
    currency: "EUR",
    currencySymbol: "€",
    grade: {
      scaleName: "German 1.0–4.0 scale",
      passMark: "4.0 (1.0 is best)",
      description: "German grades run from 1.0 (best) to 4.0 (pass). This converter uses the modified Bavarian formula with 50% as the pass mark. Below 50% counts as 5.0 (fail).",
      scale: "german",
      resultLabel: "German grade",
    },
    proofOfFunds: {
      label: "Blocked account (Sperrkonto) estimate",
      monthly: 1027,
      months: 12,
      note: "Estimate only. German student visa rules change each year. Check the official German embassy or consulate page before you apply.",
    },
    relocation: {
      intro: "Typical first-month costs in Germany. Edit each row to match your city and lease.",
      rows: budget(1500, 750, 320, 60, 120, 40, 75, 150),
    },
    salary: {
      label: "Net salary estimate",
      model: "de",
      taxLabel: "Lohnsteuer",
      socialLabel: "Social contributions (health, pension, unemployment, care)",
      note: "Single-person estimate with standard social contributions and a simplified Lohnsteuer curve. Tax class, church tax, insurance and city change the real number.",
      optionLabel: "Steuerklasse (tax class)",
      options: [
        { value: "I", label: "Steuerklasse I · single", factor: 1 },
        { value: "II", label: "Steuerklasse II · single parent", factor: 0.85 },
        { value: "III", label: "Steuerklasse III · married (higher earner)", factor: 0.55 },
        { value: "IV", label: "Steuerklasse IV · married (equal)", factor: 1 },
        { value: "V", label: "Steuerklasse V · married (lower earner)", factor: 1.35 },
        { value: "VI", label: "Steuerklasse VI · second job", factor: 1.45 },
      ],
    },
    cv: {
      style: "european",
      standard: "German Lebenslauf",
      label: "German Lebenslauf (tabular, chronological)",
      showPhoto: true,
      notes: [
        "Use a clear tabular layout with dates on the left.",
        "A professional photo is common but optional.",
        "Explain any gap longer than three months.",
        "Finish with place, date and signature (handwritten on print).",
      ],
      aiRules: ["Tabular chronological format", "Photo optional", "Explain career gaps", "City and date footer"],
    },
  },
  at: {
    code: "at",
    name: "Austria",
    flag: "🇦🇹",
    currency: "EUR",
    currencySymbol: "€",
    grade: {
      scaleName: "Austrian 1–5 scale",
      passMark: "4 (1 is best)",
      description: "Austrian grades run from 1 (best) to 5 (fail). A pass needs at least 50%. This estimate maps your percentage to a 1–5 grade.",
      scale: "austrian",
      resultLabel: "Austrian grade",
    },
    proofOfFunds: {
      label: "Proof of funds estimate",
      monthly: 1200,
      months: 12,
      note: "Estimate only. Austrian residence and student visa rules set their own amounts. Check the official Austrian authority page.",
    },
    relocation: {
      intro: "Typical first-month costs in Austria. Edit each row to match your city and lease.",
      rows: budget(1400, 720, 310, 50, 110, 35, 80, 140),
    },
    salary: {
      label: "Net salary estimate",
      model: "flat",
      taxLabel: "Lohnsteuer",
      socialLabel: "Sozialversicherung",
      incomeTaxRate: 0.22,
      socialRate: 0.18,
      note: "Rough single-person estimate including income tax and social insurance. Your tax office and family status change the real number.",
    },
    cv: {
      style: "european",
      standard: "Austrian Lebenslauf",
      label: "Austrian Lebenslauf (tabular, chronological)",
      showPhoto: true,
      notes: [
        "Use a tabular, chronological format.",
        "A photo is common but optional.",
        "Add place, date and signature on the printed copy.",
      ],
      aiRules: ["Tabular chronological format", "Photo optional", "Place, date and signature footer"],
    },
  },
  ch: {
    code: "ch",
    name: "Switzerland",
    flag: "🇨🇭",
    currency: "CHF",
    currencySymbol: "CHF ",
    grade: {
      scaleName: "Swiss 6–1 scale",
      passMark: "4 (6 is best)",
      description: "Swiss grades run from 6 (best) to 1 (lowest). 4 is the pass mark. This estimate maps percentage linearly: 6 − 4 × (100 − percent) / 100.",
      scale: "swiss",
      resultLabel: "Swiss grade",
    },
    proofOfFunds: {
      label: "Proof of funds estimate",
      monthly: 2100,
      months: 12,
      note: "Estimate only. Swiss cantonal migration offices set the real amount. Check the official canton page.",
    },
    relocation: {
      intro: "Typical first-month costs in Switzerland. Edit each row to match your canton and lease.",
      rows: budget(2500, 1300, 450, 90, 320, 60, 110, 220),
    },
    salary: {
      label: "Net salary estimate",
      model: "flat",
      taxLabel: "Income tax / withholding tax",
      socialLabel: "Social insurance (AHV/IV, pension, health)",
      incomeTaxRate: 12,
      socialRate: 12,
      note: "Rough single-person estimate including withholding tax and social insurance. Canton and permit change the real number.",
    },
    cv: {
      style: "european",
      standard: "Swiss CV",
      label: "Swiss CV / Lebenslauf (structured, chronological)",
      showPhoto: true,
      notes: [
        "Keep it one to two pages and structured.",
        "A photo is optional and common in some sectors.",
        "List language levels with CEFR codes (for example German B1).",
      ],
      aiRules: ["Structured chronological layout", "Photo optional", "CEFR language levels"],
    },
  },
  fr: {
    code: "fr",
    name: "France",
    flag: "🇫🇷",
    currency: "EUR",
    currencySymbol: "€",
    grade: {
      scaleName: "French 0–20 scale",
      passMark: "10 / 20",
      description: "French grades run from 0 to 20. 10 is the pass mark. This estimate maps percentage linearly: 20 × percent / 100.",
      scale: "french",
      resultLabel: "French grade",
    },
    proofOfFunds: {
      label: "Proof of funds estimate (student visa)",
      monthly: 615,
      months: 12,
      note: "Estimate only. French student visa proof-of-funds amounts are updated by the authorities. Check the official France-Visas page.",
    },
    relocation: {
      intro: "Typical first-month costs in France. Edit each row to match your city and lease.",
      rows: budget(1200, 650, 300, 55, 45, 30, 99, 140),
    },
    salary: {
      label: "Brut → Net salary estimate",
      model: "fr",
      taxLabel: "Impôt sur le revenu (prélèvement)",
      socialLabel: "Cotisations sociales (brut → net)",
      note: "Rough single-person estimate: social contributions are removed from gross pay first, then a simplified income tax is applied. Contract and household change the real number.",
    },
    cv: {
      style: "european",
      standard: "French CV",
      label: "French CV (one page, reverse chronological)",
      showPhoto: false,
      notes: [
        "Keep it to one page when you are early in your career.",
        "A photo is optional and less common now.",
        "Add a short headline and a skills section.",
      ],
      aiRules: ["One-page reverse chronological CV", "Short headline", "Skills section", "Photo optional"],
    },
  },
  ca: {
    code: "ca",
    name: "Canada (Quebec)",
    flag: "🇨🇦",
    currency: "CAD",
    currencySymbol: "C$",
    grade: {
      scaleName: "Canadian percentage / letter grade",
      passMark: "50% (D)",
      description: "Canadian schools usually report percentages and letter grades. This tool shows both from your percentage.",
      scale: "percent",
      resultLabel: "Canadian grade",
    },
    proofOfFunds: {
      label: "Proof of funds estimate (study permit, single student)",
      monthly: 1719,
      months: 12,
      note: "Estimate only. Canadian study permit proof-of-funds amounts change each year. Check the official IRCC page.",
    },
    relocation: {
      intro: "Typical first-month costs in Canada (CAD). Edit each row to match your city and lease.",
      rows: budget(2200, 1400, 450, 110, 75, 70, 235, 220),
    },
    salary: {
      label: "Net salary estimate",
      model: "flat",
      taxLabel: "Federal + provincial income tax",
      socialLabel: "CPP / QPP & EI premiums",
      incomeTaxRate: 18,
      socialRate: 13,
      note: "Rough single-person estimate including federal and provincial tax plus EI/CPP or QPP. Province and household change the real number.",
    },
    cv: {
      style: "european",
      standard: "Canadian resume",
      label: "Canadian resume (Quebec-friendly, no photo)",
      showPhoto: false,
      notes: [
        "Do not include a photo, age, marital status or date of birth.",
        "Keep it one to two pages and focus on results.",
        "List work experience in reverse chronological order.",
        "For Quebec roles, add French and English proficiency levels.",
      ],
      aiRules: ["No photo or personal details", "Reverse chronological", "Results-focused bullet points"],
    },
  },
  be: {
    code: "be",
    name: "Belgium",
    flag: "🇧🇪",
    currency: "EUR",
    currencySymbol: "€",
    grade: {
      scaleName: "Belgian 0–20 scale",
      passMark: "10 / 20",
      description: "Belgian universities use a 0–20 scale. 10 is the pass mark. This estimate maps percentage linearly: 20 × percent / 100.",
      scale: "french",
      resultLabel: "Belgian grade",
    },
    proofOfFunds: {
      label: "Proof of funds estimate (student visa)",
      monthly: 750,
      months: 12,
      note: "Estimate only. Belgian student visa amounts are set by the immigration office. Check the official Belgian immigration page.",
    },
    relocation: {
      intro: "Typical first-month costs in Belgium. Edit each row to match your city and lease.",
      rows: budget(1300, 750, 320, 60, 60, 35, 150, 150),
    },
    salary: {
      label: "Net salary estimate",
      model: "flat",
      taxLabel: "Personenbelasting / Impôt des personnes physiques",
      socialLabel: "Social security contributions",
      incomeTaxRate: 28,
      socialRate: 13,
      note: "Rough single-person estimate including income tax and social security. Household and region change the real number.",
    },
    cv: {
      style: "european",
      standard: "Belgian Europass CV",
      label: "Belgian CV / Europass (chronological)",
      showPhoto: false,
      notes: [
        "Use a Europass-style chronological layout.",
        "Add language levels with CEFR codes and French/Dutch/English skills.",
        "A photo is optional.",
      ],
      aiRules: ["Europass-style chronological CV", "CEFR language levels", "Photo optional"],
    },
  },
  es: {
    code: "es",
    name: "Spain",
    flag: "🇪🇸",
    currency: "EUR",
    currencySymbol: "€",
    grade: {
      scaleName: "Spanish 0–10 scale",
      passMark: "5 / 10",
      description: "Spanish grades run from 0 to 10. 5 is the pass mark. This estimate maps percentage linearly: 10 × percent / 100.",
      scale: "spanish",
      resultLabel: "Spanish grade",
    },
    proofOfFunds: {
      label: "Proof of funds estimate (student visa)",
      monthly: 600,
      months: 12,
      note: "Estimate only, based on the IPREM reference used for student stays. Check the official Spanish consulate page.",
    },
    relocation: {
      intro: "Typical first-month costs in Spain. Edit each row to match your city and lease.",
      rows: budget(1200, 650, 280, 40, 60, 35, 80, 120),
    },
    salary: {
      label: "Net salary estimate (nómina)",
      model: "es",
      taxLabel: "IRPF",
      socialLabel: "Seguridad Social",
      note: "Rough single-person estimate with a simplified IRPF scale and 6.5% social security. Region and contract change the real number.",
    },
    cv: {
      style: "european",
      standard: "Spanish CV",
      label: "Spanish CV / Europass (chronological)",
      showPhoto: false,
      notes: [
        "A photo is optional. Many employers accept no photo.",
        "Keep it one to two pages with clear dates.",
        "Add a short profile and your language levels.",
      ],
      aiRules: ["Europass-style chronological CV", "Short profile", "CEFR language levels"],
    },
  },
  mx: {
    code: "mx",
    name: "Mexico",
    flag: "🇲🇽",
    currency: "USD",
    currencySymbol: "US$",
    grade: {
      scaleName: "Mexican 0–10 scale",
      passMark: "6 / 10",
      description: "Mexican schools often use a 0–10 scale. 6 is the common pass mark. This estimate maps percentage linearly: 10 × percent / 100.",
      scale: "spanish",
      resultLabel: "Mexican grade",
    },
    proofOfFunds: {
      label: "Proof of funds estimate",
      monthly: 1000,
      months: 12,
      note: "Estimate only in USD for orientation. Mexican authorities set their own amounts. Check the official INM page.",
    },
    relocation: {
      intro: "Typical first-month costs in Mexico (USD orientation). Edit each row to match your city.",
      rows: budget(800, 650, 250, 50, 60, 30, 80, 120),
    },
    salary: {
      label: "Net salary estimate",
      model: "flat",
      taxLabel: "ISR (income tax)",
      socialLabel: "IMSS / social security",
      incomeTaxRate: 15,
      socialRate: 8,
      note: "Rough single-person estimate including income tax and social security. The real number depends on your employer and state.",
    },
    cv: {
      style: "european",
      standard: "Mexican CV",
      label: "Mexican CV (Spanish, chronological)",
      showPhoto: false,
      notes: [
        "Write the CV in Spanish for most local employers.",
        "A photo is optional.",
        "List personal references only when an employer asks.",
      ],
      aiRules: ["Spanish chronological CV", "No references unless requested", "Photo optional"],
    },
  },
  ar: {
    code: "ar",
    name: "Argentina",
    flag: "🇦🇷",
    currency: "USD",
    currencySymbol: "US$",
    grade: {
      scaleName: "Argentine 0–10 scale",
      passMark: "4 / 10",
      description: "Argentine universities often use a 0–10 scale. This estimate maps percentage linearly: 10 × percent / 100, with 4 as the common pass mark.",
      scale: "spanish",
      resultLabel: "Argentine grade",
    },
    proofOfFunds: {
      label: "Proof of funds estimate",
      monthly: 800,
      months: 12,
      note: "Estimate only in USD for orientation. Argentine migration authorities set their own amounts. Check the official Migraciones page.",
    },
    relocation: {
      intro: "Typical first-month costs in Argentina (USD orientation). Edit each row to match your city.",
      rows: budget(700, 450, 200, 40, 50, 25, 60, 100),
    },
    salary: {
      label: "Net salary estimate",
      model: "flat",
      taxLabel: "Impuesto a las Ganancias",
      socialLabel: "Aportes y contribuciones",
      incomeTaxRate: 18,
      socialRate: 17,
      note: "Rough single-person estimate. Inflation, employer and category change the real number.",
    },
    cv: {
      style: "european",
      standard: "Argentine CV",
      label: "Argentine CV (Spanish, chronological)",
      showPhoto: false,
      notes: [
        "Write the CV in Spanish and keep it to one to two pages.",
        "A photo is optional.",
        "List languages with CEFR levels.",
      ],
      aiRules: ["Spanish chronological CV", "CEFR language levels", "Photo optional"],
    },
  },
  it: {
    code: "it",
    name: "Italy",
    flag: "🇮🇹",
    currency: "EUR",
    currencySymbol: "€",
    grade: {
      scaleName: "Italian 18–30 scale + 110 e lode",
      passMark: "18 / 30 (60%)",
      description: "Italian university exams use 18–30, with 30 e lode for excellent work. The thesis grade uses 110 e lode. This estimate maps 60% to 18 and 100% to 30; 95%+ shows 30 e lode.",
      scale: "italian",
      resultLabel: "Italian grade",
    },
    proofOfFunds: {
      label: "Student funds estimate (Dichiarazione di Valore)",
      monthly: 600,
      months: 12,
      note: "Estimate only. Italian student visas need proof of funds, accommodation and health insurance, plus a Dichiarazione di Valore for your degree. Check the official Italian consulate page.",
    },
    relocation: {
      intro: "Typical first-month costs in Italy. Edit each row to match your city and lease.",
      rows: budget(1200, 650, 280, 40, 80, 30, 80, 130),
    },
    salary: {
      label: "Stipendio netto estimate",
      model: "it",
      taxLabel: "IRPEF (national income tax)",
      socialLabel: "Contributi INPS",
      note: "Rough single-person estimate with a simplified IRPEF scale, 9.5% INPS contributions and a small regional surcharge. Contract and region change the real number.",
    },
    cv: {
      style: "european",
      standard: "Italian CV / Europass",
      label: "Italian Curriculum Vitae (Europass, chronological)",
      showPhoto: false,
      notes: [
        "Use a Europass-style chronological CV, usually one to two pages.",
        "A photo is optional and less common now.",
        "Add CEFR language levels and clear dates.",
      ],
      aiRules: ["Europass chronological CV", "CEFR language levels", "Clear dates", "Photo optional"],
    },
  },
  pt: {
    code: "pt",
    name: "Portugal",
    flag: "🇵🇹",
    currency: "EUR",
    currencySymbol: "€",
    grade: {
      scaleName: "Portuguese 0–20 scale",
      passMark: "10 / 20",
      description: "Portuguese universities use a 0–20 scale. 10 is the pass mark. This estimate maps percentage linearly: 20 × percent / 100.",
      scale: "portuguese",
      resultLabel: "Portuguese grade",
    },
    proofOfFunds: {
      label: "D7 / D8 or student visa funds estimate",
      monthly: 870,
      months: 12,
      note: "Estimate only. Portugal D7/D8 passive-income visas and student visas ask for proof of monthly income or savings. Check the official Portuguese consulate page.",
    },
    relocation: {
      intro: "Typical first-month costs in Portugal. Edit each row to match your city and lease.",
      rows: budget(1100, 650, 260, 40, 55, 30, 90, 120),
    },
    salary: {
      label: "Salário líquido estimate",
      model: "pt",
      taxLabel: "IRS",
      socialLabel: "Segurança Social",
      note: "Rough single-person estimate with a simplified IRS scale and 11% Social Security. Family and region change the real number.",
    },
    cv: {
      style: "european",
      standard: "Portuguese CV",
      label: "Portuguese CV / Europass (chronological)",
      showPhoto: false,
      notes: [
        "Use a Europass-style CV with clear dates and CEFR languages.",
        "A photo is optional.",
        "Keep it to one to two pages.",
      ],
      aiRules: ["Europass chronological CV", "CEFR language levels", "One to two pages"],
    },
  },
  br: {
    code: "br",
    name: "Brazil",
    flag: "🇧🇷",
    currency: "BRL",
    currencySymbol: "R$",
    grade: {
      scaleName: "Brazilian 0–10 scale",
      passMark: "6 / 10",
      description: "Brazilian universities usually use a 0–10 scale. 6 is the common pass mark. This estimate maps percentage linearly: 10 × percent / 100.",
      scale: "brazilian",
      resultLabel: "Brazilian grade",
    },
    proofOfFunds: {
      label: "Student visa / living funds estimate",
      monthly: 2500,
      months: 12,
      note: "Estimate only in BRL. Brazilian consulates set proof-of-funds amounts for student visas. Check the official Brazilian consulate page.",
    },
    relocation: {
      intro: "Typical first-month costs in Brazil (BRL). Edit each row to match your city.",
      rows: budget(3000, 1800, 800, 200, 250, 120, 400, 400),
    },
    salary: {
      label: "Salário líquido estimate",
      model: "flat",
      taxLabel: "IRRF (income tax)",
      socialLabel: "INSS",
      incomeTaxRate: 18,
      socialRate: 11,
      note: "Rough single-person estimate including INSS and IRRF. Employer and city change the real number.",
    },
    cv: {
      style: "european",
      standard: "Brazilian CV",
      label: "Brazilian CV (Currículo, chronological)",
      showPhoto: false,
      notes: [
        "Write the CV in Portuguese and keep it to one to two pages.",
        "A photo is optional and less common for corporate roles.",
        "Add education, languages and clear dates.",
      ],
      aiRules: ["Portuguese chronological CV", "CEFR language levels", "Photo optional"],
    },
  },
  jp: {
    code: "jp",
    name: "Japan",
    flag: "🇯🇵",
    currency: "JPY",
    currencySymbol: "¥",
    grade: {
      scaleName: "Japanese S/A/B/C + 4.0 GPA",
      passMark: "C / 60%",
      description: "Japanese universities often use S/A/B/C grades and a 4.0 GPA. This converter shows a letter grade (S 90+, A 80+, B 70+, C 60+) and an estimated 4.0 GPA.",
      scale: "japan",
      resultLabel: "Japanese grade",
    },
    proofOfFunds: {
      label: "COE / student living funds estimate",
      monthly: 160000,
      months: 12,
      note: "Estimate only in JPY for a Certificate of Eligibility (COE) and student visa. Schools and regional immigration offices may ask for different amounts. Check the official immigration page.",
    },
    relocation: {
      intro: "Typical first-month costs in Japan (JPY). Edit each row to match your city and share house or apartment.",
      rows: budget(250000, 90000, 45000, 12000, 25000, 8000, 6000, 40000),
    },
    salary: {
      label: "Net salary estimate (手取り)",
      model: "ja",
      taxLabel: "Income tax + residence tax",
      socialLabel: "Social insurance (health, pension, employment)",
      note: "Rough single-person estimate with simplified national income tax brackets, 10% residence tax and about 15% social insurance. Prefecture and age change the real number.",
    },
    cv: {
      style: "japanese",
      standard: "Japanese Rirekisho & Shokumu-keirekisho",
      label: "履歴書 Rirekisho & 職務経歴書 Shokumu-keirekisho",
      showPhoto: true,
      notes: [
        "Use JIS-style sections with furigana above your name.",
        "Add visa status and commuting time or nearest station.",
        "Write a short self-PR (自己PR) section.",
        "Rirekisho is usually hand-written or a strict printable template; Shokumu-keirekisho is your detailed work history.",
      ],
      aiRules: ["JIS-style Rirekisho sections", "Furigana name field", "Visa status and commuting fields", "Self-PR (自己PR)", "Professional photo common"],
    },
  },
  ae: {
    code: "ae",
    name: "UAE",
    flag: "🇦🇪",
    currency: "AED",
    currencySymbol: "AED ",
    grade: {
      scaleName: "UAE 4.0 GPA & percentage",
      passMark: "2.0 GPA / 60%",
      description: "UAE universities and international employers usually ask for a 4.0 GPA and percentage. This estimate converts your percentage to a 4.0 GPA and a letter grade.",
      scale: "gpa",
      resultLabel: "International GPA",
    },
    proofOfFunds: {
      label: "Employment / freelance visa setup & living funds",
      monthly: 4000,
      months: 6,
      note: "Estimate only in AED. UAE employment visas are usually sponsored by the employer; freelance and Golden Visa routes have their own setup costs. Check official UAE authority pages.",
    },
    relocation: {
      intro: "Typical first-month costs in the UAE (AED). Edit each row to match your emirate and housing.",
      rows: budget(6000, 4500, 1500, 400, 700, 300, 3500, 1500),
    },
    salary: {
      label: "Net salary estimate (0% income tax)",
      model: "ae",
      taxLabel: "Personal income tax",
      socialLabel: "Social contributions (employee)",
      note: "The UAE has no personal income tax on salaries. End-of-service gratuity is not deducted from monthly pay. Your package and housing allowance change the real number.",
    },
    cv: {
      style: "gulf",
      standard: "UAE / Global ATS CV",
      label: "UAE / Global ATS CV (modern, English or bilingual)",
      showPhoto: true,
      notes: [
        "Use a clean, single-column ATS-friendly layout in English or English + Arabic.",
        "Add visa status and notice period near the top.",
        "A professional photo is common in the Gulf but optional for multinational ATS roles.",
        "Focus on achievements, regional experience and certifications.",
      ],
      aiRules: ["ATS-friendly single-column layout", "Visa status field", "Notice period field", "English or bilingual", "Photo optional"],
    },
  },
  sa: {
    code: "sa",
    name: "Saudi Arabia",
    flag: "🇸🇦",
    currency: "SAR",
    currencySymbol: "SAR ",
    grade: {
      scaleName: "Saudi 4.0 GPA & percentage",
      passMark: "2.0 GPA / 60%",
      description: "Saudi universities and international employers usually ask for a 4.0 GPA and percentage. This estimate converts your percentage to a 4.0 GPA and a letter grade.",
      scale: "gpa",
      resultLabel: "International GPA",
    },
    proofOfFunds: {
      label: "Employment / business visa setup & living funds",
      monthly: 3500,
      months: 6,
      note: "Estimate only in SAR. Employment visas are usually employer-sponsored; business and premium residency routes have separate costs. Check official Saudi authority pages.",
    },
    relocation: {
      intro: "Typical first-month costs in Saudi Arabia (SAR). Edit each row to match your city.",
      rows: budget(5000, 3500, 1200, 500, 600, 250, 3000, 1200),
    },
    salary: {
      label: "Net salary estimate (0% income tax for expats)",
      model: "flat",
      taxLabel: "Personal income tax",
      socialLabel: "GOSI / social insurance",
      incomeTaxRate: 0,
      socialRate: 0,
      note: "Salaried expatriates normally pay no personal income tax in Saudi Arabia. GOSI rules depend on nationality and employer. Check your contract.",
    },
    cv: {
      style: "gulf",
      standard: "Saudi / Gulf ATS CV",
      label: "Saudi / Gulf ATS CV (English or bilingual)",
      showPhoto: true,
      notes: [
        "Use a clean ATS-friendly layout in English or English + Arabic.",
        "Add visa status, transferable Iqama status and notice period when relevant.",
        "A photo is common in the Gulf but optional for multinational roles.",
      ],
      aiRules: ["ATS-friendly layout", "Visa / Iqama status", "Notice period field", "English or bilingual"],
    },
  },
  eg: {
    code: "eg",
    name: "Egypt",
    flag: "🇪🇬",
    currency: "EGP",
    currencySymbol: "E£",
    grade: {
      scaleName: "Egyptian 4.0 GPA & percentage",
      passMark: "2.0 GPA / 60%",
      description: "Egyptian and international universities often ask for a 4.0 GPA and percentage. This estimate converts your percentage to a 4.0 GPA and a letter grade.",
      scale: "gpa",
      resultLabel: "International GPA",
    },
    proofOfFunds: {
      label: "Student / work permit funds estimate",
      monthly: 15000,
      months: 12,
      note: "Estimate only in EGP. Egyptian authorities and universities set their own amounts. Check the official Egyptian consulate or university page.",
    },
    relocation: {
      intro: "Typical first-month costs in Egypt (EGP). Edit each row to match your city.",
      rows: budget(18000, 10000, 5000, 1500, 2000, 800, 2500, 3000),
    },
    salary: {
      label: "Net salary estimate",
      model: "flat",
      taxLabel: "Income tax (Payroll)",
      socialLabel: "Social insurance",
      incomeTaxRate: 15,
      socialRate: 11,
      note: "Rough single-person estimate. Tax brackets, employer and nationality rules change the real number.",
    },
    cv: {
      style: "gulf",
      standard: "Egypt / MENA ATS CV",
      label: "Egypt / MENA ATS CV (English or bilingual)",
      showPhoto: true,
      notes: [
        "Use a clean ATS-friendly layout in English or English + Arabic.",
        "Add visa or work-permit status and notice period when relevant.",
        "A photo is optional for multinational roles.",
      ],
      aiRules: ["ATS-friendly layout", "Visa / work-permit status", "Notice period field", "English or bilingual"],
    },
  },
};

export function getToolCountry(code: string): CountryToolConfig | undefined {
  return COUNTRY_TOOLS[code] ?? undefined;
}

export function getToolCountries(codes: string[]): CountryToolConfig[] {
  const list = codes.map((code) => COUNTRY_TOOLS[code]).filter(Boolean);
  return list.length > 0 ? list : [];
}

function progressiveTax(annualTaxable: number, brackets: Array<{ upTo: number; rate: number }>): number {
  let tax = 0;
  let lower = 0;
  for (const bracket of brackets) {
    const amount = Math.max(0, Math.min(annualTaxable, bracket.upTo) - lower);
    tax += amount * bracket.rate;
    lower = bracket.upTo;
    if (annualTaxable <= bracket.upTo) break;
  }
  return tax;
}

export function estimateNetSalary(country: CountryToolConfig, grossMonthly: number, optionValue?: string): SalaryBreakdown {
  const gross = Math.max(0, grossMonthly);
  const annualGross = gross * 12;
  const model = country.salary.model;
  let annualIncomeTax = 0;
  let annualSocial = 0;
  let otherMonthly = 0;
  let note = country.salary.note;

  if (model === "de") {
    const taxable = Math.max(0, annualGross - 12300);
    const baseTax = progressiveTax(taxable, [
      { upTo: 18000, rate: 0.18 },
      { upTo: 42000, rate: 0.28 },
      { upTo: 90000, rate: 0.36 },
      { upTo: Infinity, rate: 0.42 },
    ]);
    const factor = country.salary.options?.find((item) => item.value === optionValue)?.factor ?? 1;
    annualIncomeTax = baseTax * factor;
    annualSocial = Math.min(gross, 5200) * 0.205 * 12;
    note = `Steuerklasse ${optionValue ?? "I"} applied. ${country.salary.note}`;
  } else if (model === "fr") {
    annualSocial = annualGross * 0.22;
    const taxable = Math.max(0, annualGross - annualSocial - 11000);
    annualIncomeTax = progressiveTax(taxable, [
      { upTo: 12000, rate: 0 },
      { upTo: 30000, rate: 0.11 },
      { upTo: 55000, rate: 0.2 },
      { upTo: Infinity, rate: 0.3 },
    ]);
  } else if (model === "it") {
    annualIncomeTax = progressiveTax(annualGross, [
      { upTo: 28000, rate: 0.23 },
      { upTo: 50000, rate: 0.35 },
      { upTo: Infinity, rate: 0.43 },
    ]);
    annualIncomeTax += annualGross * 0.015;
    annualSocial = annualGross * 0.095;
  } else if (model === "es") {
    annualIncomeTax = progressiveTax(annualGross, [
      { upTo: 12500, rate: 0.1 },
      { upTo: 20000, rate: 0.16 },
      { upTo: 35000, rate: 0.24 },
      { upTo: 60000, rate: 0.32 },
      { upTo: Infinity, rate: 0.4 },
    ]);
    annualSocial = annualGross * 0.065;
  } else if (model === "pt") {
    annualIncomeTax = progressiveTax(annualGross, [
      { upTo: 15000, rate: 0.13 },
      { upTo: 30000, rate: 0.22 },
      { upTo: 60000, rate: 0.32 },
      { upTo: Infinity, rate: 0.4 },
    ]);
    annualSocial = annualGross * 0.11;
  } else if (model === "ja") {
    const incomeTax = progressiveTax(annualGross, [
      { upTo: 1950000, rate: 0.05 },
      { upTo: 3300000, rate: 0.1 },
      { upTo: 6950000, rate: 0.2 },
      { upTo: 9000000, rate: 0.23 },
      { upTo: Infinity, rate: 0.33 },
    ]);
    const residenceTax = annualGross * 0.1;
    annualIncomeTax = incomeTax + residenceTax;
    annualSocial = annualGross * 0.15;
  } else if (model === "ae") {
    annualIncomeTax = 0;
    annualSocial = 0;
    note = `UAE personal income tax is 0%. ${country.salary.note}`;
  } else {
    annualIncomeTax = annualGross * ((country.salary.incomeTaxRate ?? 0) / 100);
    annualSocial = annualGross * ((country.salary.socialRate ?? 0) / 100);
  }

  const incomeTax = annualIncomeTax / 12;
  const social = annualSocial / 12;
  const other = otherMonthly;
  const netMonthly = Math.max(0, gross - incomeTax - social - other);
  const effectiveRate = gross > 0 ? (gross - netMonthly) / gross : 0;
  return {
    grossMonthly: gross,
    netMonthly,
    netAnnual: netMonthly * 12,
    effectiveRate,
    incomeTax,
    social,
    other,
    note,
  };
}
