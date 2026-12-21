export interface ExamBody {
  id: string;
  name: string;
  languageCode: string;
  levels: string[];
  moduleOptions: string[];
  typicalFee: string;
  resultTurnaround: string;
  recognition: string[];
  officialUrl: string;
  description: string;
}

export interface TestCenter {
  id: string;
  name: string;
  city: string;
  country: string;
  examBodyId: string;
  examDatesUrl: string;
}

export const EXAM_BODIES: Record<string, ExamBody[]> = {
  de: [
    {
      id: "goethe",
      name: "Goethe-Institut",
      languageCode: "de",
      levels: ["A1", "A2", "B1", "B2", "C1", "C2"],
      moduleOptions: ["Full Exam (All 4 Modules)", "Single Module Retake"],
      typicalFee: "€130–€260",
      resultTurnaround: "2–6 weeks",
      recognition: ["Embassy Visa", "University", "Citizenship"],
      officialUrl: "https://www.goethe.de",
      description: "Internationally recognized German exams, accepted worldwide for visas, universities, and citizenship.",
    },
    {
      id: "telc",
      name: "telc gGmbH",
      languageCode: "de",
      levels: ["A1", "A2", "B1", "B2", "C1", "C2"],
      moduleOptions: ["Full Exam (All 4 Modules)", "Single Module Retake"],
      typicalFee: "€130–€260",
      resultTurnaround: "2–6 weeks",
      recognition: ["Embassy Visa", "University", "Citizenship"],
      officialUrl: "https://www.telc.net",
      description: "telc Deutsch exams incl. B1/B2 and Pflege, widely accepted for immigration and work.",
    },
    {
      id: "osd",
      name: "ÖSD (Österreichisches Sprachdiplom Deutsch)",
      languageCode: "de",
      levels: ["A1", "A2", "B1", "B2", "C1", "C2"],
      moduleOptions: ["Full Exam (All 4 Modules)", "Single Module Retake"],
      typicalFee: "€130–€260",
      resultTurnaround: "2–6 weeks",
      recognition: ["Embassy Visa", "University", "Citizenship"],
      officialUrl: "https://www.osd.at",
      description: "Internationally recognized for German, Austrian, and Swiss visas and universities.",
    },
    {
      id: "testdaf",
      name: "TestDaF",
      languageCode: "de",
      levels: ["B2", "C1"],
      moduleOptions: ["Full Exam (All 4 Modules)", "Digital", "Paper-based"],
      typicalFee: "€130–€260",
      resultTurnaround: "2–6 weeks",
      recognition: ["University", "Embassy Visa"],
      officialUrl: "https://www.testdaf.de",
      description: "Digital and paper-based exam for German university admission.",
    },
    {
      id: "dsh",
      name: "DSH",
      languageCode: "de",
      levels: ["B2", "C1", "C2"],
      moduleOptions: ["Full Exam (All 4 Modules)", "University-administered"],
      typicalFee: "€130–€260",
      resultTurnaround: "2–6 weeks",
      recognition: ["University"],
      officialUrl: "https://www.dsh.de",
      description: "University-administered German language entrance exam in Germany.",
    },
  ],
  fr: [
    {
      id: "delf-dalf",
      name: "DELF / DALF",
      languageCode: "fr",
      levels: ["A1", "A2", "B1", "B2", "C1", "C2"],
      moduleOptions: ["Full Exam (All 4 Modules)", "Single Module Retake"],
      typicalFee: "€100–€250",
      resultTurnaround: "4–8 weeks",
      recognition: ["Embassy Visa", "University", "Citizenship"],
      officialUrl: "https://www.france-education-international.fr",
      description: "Alliance Française / France Éducation International. Accepted for French citizenship and university admission.",
    },
    {
      id: "tcf",
      name: "TCF",
      languageCode: "fr",
      levels: ["A1", "A2", "B1", "B2", "C1", "C2"],
      moduleOptions: ["Full Exam (All 4 Modules)", "Single Module Retake"],
      typicalFee: "€100–€250",
      resultTurnaround: "4–8 weeks",
      recognition: ["Embassy Visa", "University", "Citizenship"],
      officialUrl: "https://www.france-education-international.fr",
      description: "Test de Connaissance du Français. Flexible format for immigration and study.",
    },
    {
      id: "tef",
      name: "TEF",
      languageCode: "fr",
      levels: ["A1", "A2", "B1", "B2", "C1", "C2"],
      moduleOptions: ["Full Exam (All 4 Modules)", "Single Module Retake"],
      typicalFee: "€100–€250",
      resultTurnaround: "4–8 weeks",
      recognition: ["Embassy Visa", "University", "Citizenship"],
      officialUrl: "https://www.lefrancaisdesaffaires.fr",
      description: "TEF (CCI Paris / Canada). Accepted for Canadian immigration and French citizenship.",
    },
  ],
  es: [
    {
      id: "dele",
      name: "DELE",
      languageCode: "es",
      levels: ["A1", "A2", "B1", "B2", "C1", "C2"],
      moduleOptions: ["Full Exam (All 4 Modules)", "Single Module Retake"],
      typicalFee: "€100–€220",
      resultTurnaround: "2–3 months",
      recognition: ["Embassy Visa", "University", "Citizenship"],
      officialUrl: "https://examenes.cervantes.es",
      description: "Instituto Cervantes. Official Spanish diploma, recognized worldwide.",
    },
    {
      id: "sielet",
      name: "SIELE",
      languageCode: "es",
      levels: ["A1", "A2", "B1", "B2", "C1", "C2"],
      moduleOptions: ["Full Exam (All 4 Modules)", "Single Module Retake", "Online / Remote Proctored"],
      typicalFee: "€100–€220",
      resultTurnaround: "3 weeks",
      recognition: ["Embassy Visa", "University"],
      officialUrl: "https://www.siele.org",
      description: "Digital Spanish exam, available online and at test centers.",
    },
  ],
  it: [
    {
      id: "cils",
      name: "CILS",
      languageCode: "it",
      levels: ["A1", "A2", "B1", "B2", "C1", "C2"],
      moduleOptions: ["Full Exam (All 4 Modules)", "Single Module Retake"],
      typicalFee: "€80–€200",
      resultTurnaround: "2–4 months",
      recognition: ["Embassy Visa", "University", "Citizenship"],
      officialUrl: "https://cils.unistrasi.it",
      description: "Università per Stranieri di Siena. Italian language certification.",
    },
    {
      id: "celi",
      name: "CELI",
      languageCode: "it",
      levels: ["A1", "A2", "B1", "B2", "C1", "C2"],
      moduleOptions: ["Full Exam (All 4 Modules)", "Single Module Retake"],
      typicalFee: "€80–€200",
      resultTurnaround: "2–4 months",
      recognition: ["Embassy Visa", "University", "Citizenship"],
      officialUrl: "https://www.cvcl.it",
      description: "Università per Stranieri di Perugia. Italian language certification.",
    },
    {
      id: "plida",
      name: "PLIDA",
      languageCode: "it",
      levels: ["A1", "A2", "B1", "B2", "C1", "C2"],
      moduleOptions: ["Full Exam (All 4 Modules)", "Single Module Retake"],
      typicalFee: "€80–€200",
      resultTurnaround: "2–4 months",
      recognition: ["Embassy Visa", "University", "Citizenship"],
      officialUrl: "https://www.plida.it",
      description: "Dante Alighieri Society. Italian language certification.",
    },
  ],
  pt: [
    {
      id: "caple",
      name: "CAPLE",
      languageCode: "pt",
      levels: ["A1", "A2", "B1", "B2", "C1", "C2"],
      moduleOptions: ["Full Exam (All 4 Modules)", "Single Module Retake"],
      typicalFee: "€80–€180",
      resultTurnaround: "4–8 weeks",
      recognition: ["Embassy Visa", "University", "Citizenship"],
      officialUrl: "https://caple.letras.ulisboa.pt",
      description: "Universidade de Lisboa. Portuguese language certification (European Portuguese).",
    },
    {
      id: "celpe-bras",
      name: "CELPE-Bras",
      languageCode: "pt",
      levels: ["Intermediate", "Upper Intermediate", "Advanced", "Superior"],
      moduleOptions: ["Full Exam (All 4 Modules)", "Single Module Retake"],
      typicalFee: "€80–€180",
      resultTurnaround: "4–8 weeks",
      recognition: ["Embassy Visa", "University", "Citizenship"],
      officialUrl: "https://celpebras.inep.gov.br",
      description: "Brazilian Ministry of Education. Portuguese language certification (Brazilian Portuguese).",
    },
  ],
  ja: [
    {
      id: "jlpt",
      name: "JLPT (N5–N1)",
      languageCode: "ja",
      levels: ["N5", "N4", "N3", "N2", "N1"],
      moduleOptions: ["Full Exam (All Sections)", "Listening Only", "Reading Only"],
      typicalFee: "¥5,500–¥7,000",
      resultTurnaround: "2–3 months",
      recognition: ["Embassy Visa", "University", "Work Visa"],
      officialUrl: "https://www.jlpt.jp",
      description: "Japanese Language Proficiency Test. Five levels from N5 (beginner) to N1 (advanced).",
    },
    {
      id: "jft-basic",
      name: "JFT-Basic",
      languageCode: "ja",
      levels: ["A2 equivalent"],
      moduleOptions: ["Full Exam (All Sections)", "Computer-based"],
      typicalFee: "¥5,500–¥7,000",
      resultTurnaround: "1 month",
      recognition: ["Work Visa", "Specified Skilled Worker"],
      officialUrl: "https://jft-basic.org",
      description: "Japan Foundation Test for Basic Japanese. Required for Specified Skilled Worker visa.",
    },
  ],
  ar: [
    {
      id: "alpt",
      name: "ALPT",
      languageCode: "ar",
      levels: ["A1", "A2", "B1", "B2", "C1", "C2"],
      moduleOptions: ["Full Exam (All 4 Modules)", "Single Module Retake"],
      typicalFee: "$50–$150",
      resultTurnaround: "4–6 weeks",
      recognition: ["Embassy Visa", "University"],
      officialUrl: "https://www.arabacademy.com",
      description: "Arabic Language Proficiency Test. Accepted for university admission and immigration.",
    },
    {
      id: "cima",
      name: "CIMA",
      languageCode: "ar",
      levels: ["A1", "A2", "B1", "B2", "C1", "C2"],
      moduleOptions: ["Full Exam (All 4 Modules)", "Single Module Retake"],
      typicalFee: "$50–$150",
      resultTurnaround: "4–6 weeks",
      recognition: ["Embassy Visa", "University"],
      officialUrl: "https://www.arabic-cima.com",
      description: "Certificat International de Maîtrise en Arabe. International Arabic proficiency certificate.",
    },
  ],
};

export function getExamBodiesForLanguage(languageCode: string): ExamBody[] {
  return EXAM_BODIES[languageCode] ?? [];
}

export const TEST_CENTERS: Record<string, TestCenter[]> = {
  de: [
    { id: "testdaf-global", name: "TestDaF Worldwide", city: "Worldwide", country: "Global", examBodyId: "testdaf", examDatesUrl: "https://www.testdaf.de/fuer-teilnehmende/termine/" },
    { id: "goethe-nairobi", name: "Goethe-Institut Nairobi", city: "Nairobi", country: "Kenya", examBodyId: "goethe", examDatesUrl: "https://www.goethe.de/ins/ke/en/spr/prf.html" },
    { id: "goethe-berlin", name: "Goethe-Institut Berlin", city: "Berlin", country: "Germany", examBodyId: "goethe", examDatesUrl: "https://www.goethe.de/ins/de/de/spr/prf.html" },
    { id: "goethe-munich", name: "Goethe-Institut Munich", city: "Munich", country: "Germany", examBodyId: "goethe", examDatesUrl: "https://www.goethe.de/ins/de/de/spr/prf.html" },
    { id: "goethe-frankfurt", name: "Goethe-Institut Frankfurt", city: "Frankfurt", country: "Germany", examBodyId: "goethe", examDatesUrl: "https://www.goethe.de/ins/de/de/spr/prf.html" },
    { id: "telc-nairobi", name: "telc Licensed Center Nairobi", city: "Nairobi", country: "Kenya", examBodyId: "telc", examDatesUrl: "https://www.telc.net/en/candidates/exams.html" },
    { id: "osd-nairobi", name: "ÖSD Licensed Center Nairobi", city: "Nairobi", country: "Kenya", examBodyId: "osd", examDatesUrl: "https://www.osd.at/en/exams/dates/" },
  ],
  fr: [
    { id: "af-nairobi", name: "Alliance Française Nairobi", city: "Nairobi", country: "Kenya", examBodyId: "delf-dalf", examDatesUrl: "https://www.alliancefrancaise.or.ke/exams/" },
    { id: "af-lagos", name: "Alliance Française Lagos", city: "Lagos", country: "Nigeria", examBodyId: "delf-dalf", examDatesUrl: "https://www.alliancefrancaise.org.ng/delf-dalf/" },
    { id: "af-delhi", name: "Alliance Française New Delhi", city: "New Delhi", country: "India", examBodyId: "delf-dalf", examDatesUrl: "https://www.afindia.org/delf-dalf/" },
  ],
  es: [
    { id: "ic-nairobi", name: "Instituto Cervantes Nairobi", city: "Nairobi", country: "Kenya", examBodyId: "dele", examDatesUrl: "https://nairobi.cervantes.es/en/exams/dele/" },
    { id: "ic-online", name: "SIELE Online / Remote Proctored", city: "Online", country: "Online", examBodyId: "sielet", examDatesUrl: "https://www.siele.org/en/exam-dates/" },
  ],
  it: [
    { id: "cils-nairobi", name: "CILS Licensed Center Nairobi", city: "Nairobi", country: "Kenya", examBodyId: "cils", examDatesUrl: "https://cils.unistrasi.it/" },
  ],
  pt: [
    { id: "caple-lisbon", name: "CAPLE Lisbon", city: "Lisbon", country: "Portugal", examBodyId: "caple", examDatesUrl: "https://caple.letras.ulisboa.pt/exames/" },
  ],
  ja: [
    { id: "jlpt-nairobi", name: "JLPT Test Center Nairobi", city: "Nairobi", country: "Kenya", examBodyId: "jlpt", examDatesUrl: "https://www.jlpt.jp/e/application/overseas_list.html" },
    { id: "jlpt-online", name: "JFT-Basic Online", city: "Online", country: "Online", examBodyId: "jft-basic", examDatesUrl: "https://jft-basic.org/" },
  ],
  ar: [
    { id: "alpt-nairobi", name: "ALPT Licensed Center Nairobi", city: "Nairobi", country: "Kenya", examBodyId: "alpt", examDatesUrl: "https://www.arabacademy.com/alpt/" },
  ],
};

export function getTestCentersForLanguage(languageCode: string): TestCenter[] {
  return TEST_CENTERS[languageCode] ?? [];
}

export function getTestCentersForExamBody(languageCode: string, examBodyId: string): TestCenter[] {
  return getTestCentersForLanguage(languageCode).filter((c) => c.examBodyId === examBodyId);
}
