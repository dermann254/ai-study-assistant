export type CoursebookCategory = "free_open" | "official_textbook";

export interface Coursebook {
  id: string;
  title: string;
  languageCode: string;
  languageName: string;
  level: string;
  category: CoursebookCategory;
  publisher: string;
  description: string;
  url?: string;
  hasSyllabus: boolean;
  hasPdfImport: boolean;
  seriesName?: string;
  volume?: string;
  examPrep?: string;
}

export interface CoursebookCatalog {
  [languageCode: string]: Coursebook[];
}

function makeBook(
  id: string,
  title: string,
  languageCode: string,
  languageName: string,
  level: string,
  category: CoursebookCategory,
  publisher: string,
  description: string,
  extras: Partial<Omit<Coursebook, "id" | "title" | "languageCode" | "languageName" | "level" | "category" | "publisher" | "description">> = {},
): Coursebook {
  return {
    id,
    title,
    languageCode,
    languageName,
    level,
    category,
    publisher,
    description,
    hasSyllabus: true,
    hasPdfImport: true,
    ...extras,
  };
}

/* ========================================================================= */
/* German (de)                                                               */
/* ========================================================================= */

const GERMAN_BOOKS: Coursebook[] = [
  // Official Textbooks
  makeBook("de-das-leben-a1", "Das Leben A1", "de", "German", "A1", "official_textbook", "Cornelsen", "Comprehensive German course for beginners"),
  makeBook("de-das-leben-a1-1", "Das Leben A1.1", "de", "German", "A1", "official_textbook", "Cornelsen", "Split edition volume 1"),
  makeBook("de-das-leben-a1-2", "Das Leben A1.2", "de", "German", "A1", "official_textbook", "Cornelsen", "Split edition volume 2"),
  makeBook("de-das-leben-a2", "Das Leben A2", "de", "German", "A2", "official_textbook", "Cornelsen", "Comprehensive German course for elementary"),
  makeBook("de-das-leben-a2-1", "Das Leben A2.1", "de", "German", "A2", "official_textbook", "Cornelsen", "Split edition volume 1"),
  makeBook("de-das-leben-a2-2", "Das Leben A2.2", "de", "German", "A2", "official_textbook", "Cornelsen", "Split edition volume 2"),
  makeBook("de-das-leben-b1", "Das Leben B1", "de", "German", "B1", "official_textbook", "Cornelsen", "Comprehensive German course for intermediate"),
  makeBook("de-das-leben-b1-1", "Das Leben B1.1", "de", "German", "B1", "official_textbook", "Cornelsen", "Split edition volume 1"),
  makeBook("de-das-leben-b1-2", "Das Leben B1.2", "de", "German", "B1", "official_textbook", "Cornelsen", "Split edition volume 2"),
  makeBook("de-kontext-b2", "Kontext B2", "de", "German", "B2", "official_textbook", "Cornelsen", "Advanced German course for upper intermediate"),
  makeBook("de-kontext-c1", "Kontext C1", "de", "German", "C1", "official_textbook", "Cornelsen", "Advanced German course for advanced learners"),
  makeBook("de-treffpunkt-deutsch-1", "Treffpunkt Deutsch 1", "de", "German", "A1", "official_textbook", "Pearson", "German course for A1 level"),
  makeBook("de-treffpunkt-deutsch-2", "Treffpunkt Deutsch 2", "de", "German", "A2", "official_textbook", "Pearson", "German course for A2 level"),
  makeBook("de-treffpunkt-deutsch-3", "Treffpunkt Deutsch 3", "de", "German", "B1", "official_textbook", "Pearson", "German course for B1 level"),
  makeBook("de-lagune-1", "Lagune 1", "de", "German", "A1", "official_textbook", "Hueber", "German course for A1 level"),
  makeBook("de-lagune-2", "Lagune 2", "de", "German", "A2", "official_textbook", "Hueber", "German course for A2 level"),
  makeBook("de-lagune-3", "Lagune 3", "de", "German", "B1", "official_textbook", "Hueber", "German course for B1 level"),
  makeBook("de-netzwerk-neu-a1", "Netzwerk neu A1", "de", "German", "A1", "official_textbook", "Klett", "Modern German course for A1"),
  makeBook("de-netzwerk-neu-a2", "Netzwerk neu A2", "de", "German", "A2", "official_textbook", "Klett", "Modern German course for A2"),
  makeBook("de-netzwerk-neu-b1", "Netzwerk neu B1", "de", "German", "B1", "official_textbook", "Klett", "Modern German course for B1"),
  makeBook("de-menschen-a1", "Menschen A1", "de", "German", "A1", "official_textbook", "Hueber", "German course for A1"),
  makeBook("de-menschen-a2", "Menschen A2", "de", "German", "A2", "official_textbook", "Hueber", "German course for A2"),
  makeBook("de-menschen-b1", "Menschen B1", "de", "German", "B1", "official_textbook", "Hueber", "German course for B1"),
  makeBook("de-schritte-plus-neu-1", "Schritte Plus Neu 1", "de", "German", "A1", "official_textbook", "Hueber", "German course volume 1"),
  makeBook("de-schritte-plus-neu-2", "Schritte Plus Neu 2", "de", "German", "A1", "official_textbook", "Hueber", "German course volume 2"),
  makeBook("de-schritte-plus-neu-3", "Schritte Plus Neu 3", "de", "German", "A2", "official_textbook", "Hueber", "German course volume 3"),
  makeBook("de-schritte-plus-neu-4", "Schritte Plus Neu 4", "de", "German", "A2", "official_textbook", "Hueber", "German course volume 4"),
  makeBook("de-schritte-plus-neu-5", "Schritte Plus Neu 5", "de", "German", "B1", "official_textbook", "Hueber", "German course volume 5"),
  makeBook("de-schritte-plus-neu-6", "Schritte Plus Neu 6", "de", "German", "B1", "official_textbook", "Hueber", "German course volume 6"),
  makeBook("de-studio-d-a1", "Studio d A1", "de", "German", "A1", "official_textbook", "Cornelsen", "German course for A1"),
  makeBook("de-studio-d-a2", "Studio d A2", "de", "German", "A2", "official_textbook", "Cornelsen", "German course for A2"),
  makeBook("de-studio-d-b1", "Studio d B1", "de", "German", "B1", "official_textbook", "Cornelsen", "German course for B1"),
  makeBook("de-daf-kompakt-neu-a1", "DaF kompakt neu A1", "de", "German", "A1", "official_textbook", "Klett", "Compact German course A1"),
  makeBook("de-daf-kompakt-neu-a2", "DaF kompakt neu A2", "de", "German", "A2", "official_textbook", "Klett", "Compact German course A2"),
  makeBook("de-daf-kompakt-neu-b1", "DaF kompakt neu B1", "de", "German", "B1", "official_textbook", "Klett", "Compact German course B1"),
  makeBook("de-begegnungen-a1plus", "Begegnungen A1+", "de", "German", "A1", "official_textbook", "Hueber", "German course A1+"),
  makeBook("de-begegnungen-a2plus", "Begegnungen A2+", "de", "German", "A2", "official_textbook", "Hueber", "German course A2+"),
  makeBook("de-begegnungen-b1plus", "Begegnungen B1+", "de", "German", "B1", "official_textbook", "Hueber", "German course B1+"),
  makeBook("de-sicher-b2", "Sicher! B2", "de", "German", "B2", "official_textbook", "Hueber", "German course for B2"),
  makeBook("de-sicher-c1", "Sicher! C1", "de", "German", "C1", "official_textbook", "Hueber", "German course for C1"),
  makeBook("de-aspekte-neu-b2", "Aspekte neu B2", "de", "German", "B2", "official_textbook", "Klett", "German course for B2"),
  makeBook("de-aspekte-neu-c1", "Aspekte neu C1", "de", "German", "C1", "official_textbook", "Klett", "German course for C1"),
  makeBook("de-erkundungen-b2", "Erkundungen B2", "de", "German", "B2", "official_textbook", "Schubert Verlag", "German course for B2"),
  makeBook("de-erkundungen-c1", "Erkundungen C1", "de", "German", "C1", "official_textbook", "Schubert Verlag", "German course for C1"),
  makeBook("de-erkundungen-c2", "Erkundungen C2", "de", "German", "C2", "official_textbook", "Schubert Verlag", "German course for C2"),
  makeBook("de-fit-testdaf", "Fit für den TestDaF", "de", "German", "B2", "official_textbook", "Hueber", "TestDaF preparation B2-C1", { examPrep: "TestDaF" }),
  // Free Open-Access
  makeBook("de-nicos-weg-a1", "Deutsche Welle — Nicos Weg A1", "de", "German", "A1", "free_open", "DW", "Free German course A1"),
  makeBook("de-nicos-weg-a2", "Deutsche Welle — Nicos Weg A2", "de", "German", "A2", "free_open", "DW", "Free German course A2"),
  makeBook("de-nicos-weg-b1", "Deutsche Welle — Nicos Weg B1", "de", "German", "B1", "free_open", "DW", "Free German course B1"),
  makeBook("de-fsi-german-basic-1", "FSI German Basic Vol. 1", "de", "German", "A1", "free_open", "FSI", "Free German course volume 1"),
  makeBook("de-fsi-german-basic-2", "FSI German Basic Vol. 2", "de", "German", "A2", "free_open", "FSI", "Free German course volume 2"),
  makeBook("de-dli-german-basic", "DLI German Basic", "de", "German", "A1", "free_open", "DLI", "Free German course"),
];

/* ========================================================================= */
/* French (fr)                                                               */
/* ========================================================================= */

const FRENCH_BOOKS: Coursebook[] = [
  makeBook("fr-edito-a1", "Édito A1", "fr", "French", "A1", "official_textbook", "Didier", "French course for A1"),
  makeBook("fr-edito-a2", "Édito A2", "fr", "French", "A2", "official_textbook", "Didier", "French course for A2"),
  makeBook("fr-edito-b1", "Édito B1", "fr", "French", "B1", "official_textbook", "Didier", "French course for B1"),
  makeBook("fr-edito-b2", "Édito B2", "fr", "French", "B2", "official_textbook", "Didier", "French course for B2"),
  makeBook("fr-edito-c1", "Édito C1", "fr", "French", "C1", "official_textbook", "Didier", "French course for C1"),
  makeBook("fr-alter-ego-1", "Alter Ego+ 1", "fr", "French", "A1", "official_textbook", "Hachette", "French course level 1"),
  makeBook("fr-alter-ego-2", "Alter Ego+ 2", "fr", "French", "A2", "official_textbook", "Hachette", "French course level 2"),
  makeBook("fr-alter-ego-3", "Alter Ego+ 3", "fr", "French", "B1", "official_textbook", "Hachette", "French course level 3"),
  makeBook("fr-alter-ego-4", "Alter Ego+ 4", "fr", "French", "B2", "official_textbook", "Hachette", "French course level 4"),
  makeBook("fr-alter-ego-5", "Alter Ego+ 5", "fr", "French", "C1", "official_textbook", "Hachette", "French course level 5"),
  makeBook("fr-cosmopolite-1", "Cosmopolite 1", "fr", "French", "A1", "official_textbook", "Hachette", "French course level 1"),
  makeBook("fr-cosmopolite-2", "Cosmopolite 2", "fr", "French", "A2", "official_textbook", "Hachette", "French course level 2"),
  makeBook("fr-cosmopolite-3", "Cosmopolite 3", "fr", "French", "B1", "official_textbook", "Hachette", "French course level 3"),
  makeBook("fr-cosmopolite-4", "Cosmopolite 4", "fr", "French", "B2", "official_textbook", "Hachette", "French course level 4"),
  makeBook("fr-cosmopolite-5", "Cosmopolite 5", "fr", "French", "C1", "official_textbook", "Hachette", "French course level 5"),
  makeBook("fr-defi-1", "Défi 1", "fr", "French", "A1", "official_textbook", "Hachette", "French course level 1"),
  makeBook("fr-defi-2", "Défi 2", "fr", "French", "A2", "official_textbook", "Hachette", "French course level 2"),
  makeBook("fr-defi-3", "Défi 3", "fr", "French", "B1", "official_textbook", "Hachette", "French course level 3"),
  makeBook("fr-defi-4", "Défi 4", "fr", "French", "B2", "official_textbook", "Hachette", "French course level 4"),
  makeBook("fr-saison-1", "Saison 1", "fr", "French", "A1", "official_textbook", "Hachette", "French course level 1"),
  makeBook("fr-saison-2", "Saison 2", "fr", "French", "A2", "official_textbook", "Hachette", "French course level 2"),
  makeBook("fr-saison-3", "Saison 3", "fr", "French", "B1", "official_textbook", "Hachette", "French course level 3"),
  makeBook("fr-saison-4", "Saison 4", "fr", "French", "B2", "official_textbook", "Hachette", "French course level 4"),
  makeBook("fr-taxi-1", "Le Nouveau Taxi! 1", "fr", "French", "A1", "official_textbook", "Hachette", "French course level 1"),
  makeBook("fr-taxi-2", "Le Nouveau Taxi! 2", "fr", "French", "A2", "official_textbook", "Hachette", "French course level 2"),
  makeBook("fr-taxi-3", "Le Nouveau Taxi! 3", "fr", "French", "B1", "official_textbook", "Hachette", "French course level 3"),
  // Free Open-Access
  makeBook("fr-fsi-french", "FSI French", "fr", "French", "A1", "free_open", "FSI", "Free French course"),
  makeBook("fr-dli-french", "DLI French", "fr", "French", "A1", "free_open", "DLI", "Free French course"),
  makeBook("fr-tv5monde", "TV5MONDE", "fr", "French", "A1", "free_open", "TV5MONDE", "Free French learning resources"),
];

/* ========================================================================= */
/* Spanish (es)                                                              */
/* ========================================================================= */

const SPANISH_BOOKS: Coursebook[] = [
  makeBook("es-aula-internacional-1", "Aula Internacional Plus 1", "es", "Spanish", "A1", "official_textbook", "Difusión", "Spanish course for A1"),
  makeBook("es-aula-internacional-2", "Aula Internacional Plus 2", "es", "Spanish", "A2", "official_textbook", "Difusión", "Spanish course for A2"),
  makeBook("es-aula-internacional-3", "Aula Internacional Plus 3", "es", "Spanish", "B1", "official_textbook", "Difusión", "Spanish course for B1"),
  makeBook("es-aula-internacional-4", "Aula Internacional Plus 4", "es", "Spanish", "B2", "official_textbook", "Difusión", "Spanish course for B2"),
  makeBook("es-aula-internacional-5", "Aula Internacional Plus 5", "es", "Spanish", "C1", "official_textbook", "Difusión", "Spanish course for C1"),
  makeBook("es-nuevo-prisma-a1", "Nuevo Prisma A1", "es", "Spanish", "A1", "official_textbook", "Edinumen", "Spanish course for A1"),
  makeBook("es-nuevo-prisma-a2", "Nuevo Prisma A2", "es", "Spanish", "A2", "official_textbook", "Edinumen", "Spanish course for A2"),
  makeBook("es-nuevo-prisma-b1", "Nuevo Prisma B1", "es", "Spanish", "B1", "official_textbook", "Edinumen", "Spanish course for B1"),
  makeBook("es-nuevo-prisma-b2", "Nuevo Prisma B2", "es", "Spanish", "B2", "official_textbook", "Edinumen", "Spanish course for B2"),
  makeBook("es-nuevo-prisma-c1", "Nuevo Prisma C1", "es", "Spanish", "C1", "official_textbook", "Edinumen", "Spanish course for C1"),
  makeBook("es-nuevo-prisma-c2", "Nuevo Prisma C2", "es", "Spanish", "C2", "official_textbook", "Edinumen", "Spanish course for C2"),
  makeBook("es-bitacora-1", "Bitácora 1", "es", "Spanish", "A1", "official_textbook", "Difusión", "Spanish course level 1"),
  makeBook("es-bitacora-2", "Bitácora 2", "es", "Spanish", "A2", "official_textbook", "Difusión", "Spanish course level 2"),
  makeBook("es-bitacora-3", "Bitácora 3", "es", "Spanish", "B1", "official_textbook", "Difusión", "Spanish course level 3"),
  makeBook("es-bitacora-4", "Bitácora 4", "es", "Spanish", "B2", "official_textbook", "Difusión", "Spanish course level 4"),
  makeBook("es-gente-hoy-1", "Gente Hoy 1", "es", "Spanish", "A1", "official_textbook", "Difusión", "Spanish course level 1"),
  makeBook("es-gente-hoy-2", "Gente Hoy 2", "es", "Spanish", "A2", "official_textbook", "Difusión", "Spanish course level 2"),
  makeBook("es-gente-hoy-3", "Gente Hoy 3", "es", "Spanish", "B1", "official_textbook", "Difusión", "Spanish course level 3"),
  makeBook("es-vente-1", "Vente 1", "es", "Spanish", "A1", "official_textbook", "SGEL", "Spanish course level 1"),
  makeBook("es-vente-2", "Vente 2", "es", "Spanish", "A2", "official_textbook", "SGEL", "Spanish course level 2"),
  makeBook("es-vente-3", "Vente 3", "es", "Spanish", "B1", "official_textbook", "SGEL", "Spanish course level 3"),
  // Free Open-Access
  makeBook("es-fsi-spanish", "FSI Spanish", "es", "Spanish", "A1", "free_open", "FSI", "Free Spanish course"),
  makeBook("es-dli-spanish", "DLI Spanish", "es", "Spanish", "A1", "free_open", "DLI", "Free Spanish course"),
];

/* ========================================================================= */
/* Italian (it)                                                              */
/* ========================================================================= */

const ITALIAN_BOOKS: Coursebook[] = [
  makeBook("it-nuovo-espresso-1", "Nuovo Espresso 1", "it", "Italian", "A1", "official_textbook", "Alma Edizioni", "Italian course level 1"),
  makeBook("it-nuovo-espresso-2", "Nuovo Espresso 2", "it", "Italian", "A2", "official_textbook", "Alma Edizioni", "Italian course level 2"),
  makeBook("it-nuovo-espresso-3", "Nuovo Espresso 3", "it", "Italian", "B1", "official_textbook", "Alma Edizioni", "Italian course level 3"),
  makeBook("it-nuovo-espresso-4", "Nuovo Espresso 4", "it", "Italian", "B2", "official_textbook", "Alma Edizioni", "Italian course level 4"),
  makeBook("it-nuovo-espresso-5", "Nuovo Espresso 5", "it", "Italian", "C1", "official_textbook", "Alma Edizioni", "Italian course level 5"),
  makeBook("it-nuovo-espresso-6", "Nuovo Espresso 6", "it", "Italian", "C2", "official_textbook", "Alma Edizioni", "Italian course level 6"),
  makeBook("it-nuovissimo-progetto-1", "Nuovissimo Progetto Italiano 1", "it", "Italian", "A1", "official_textbook", "Edilingua", "Italian course level 1"),
  makeBook("it-nuovissimo-progetto-2", "Nuovissimo Progetto Italiano 2", "it", "Italian", "A2", "official_textbook", "Edilingua", "Italian course level 2"),
  makeBook("it-nuovissimo-progetto-3", "Nuovissimo Progetto Italiano 3", "it", "Italian", "B1", "official_textbook", "Edilingua", "Italian course level 3"),
  makeBook("it-chiaro-a1", "Chiaro! A1", "it", "Italian", "A1", "official_textbook", "Alma Edizioni", "Italian course for A1"),
  makeBook("it-chiaro-a2", "Chiaro! A2", "it", "Italian", "A2", "official_textbook", "Alma Edizioni", "Italian course for A2"),
  makeBook("it-chiaro-b1", "Chiaro! B1", "it", "Italian", "B1", "official_textbook", "Alma Edizioni", "Italian course for B1"),
  makeBook("it-al-dente-1", "Al Dente 1", "it", "Italian", "A1", "official_textbook", "Loescher", "Italian course level 1"),
  makeBook("it-al-dente-2", "Al Dente 2", "it", "Italian", "A2", "official_textbook", "Loescher", "Italian course level 2"),
  makeBook("it-al-dente-3", "Al Dente 3", "it", "Italian", "B1", "official_textbook", "Loescher", "Italian course level 3"),
  makeBook("it-al-dente-4", "Al Dente 4", "it", "Italian", "B2", "official_textbook", "Loescher", "Italian course level 4"),
  // Free Open-Access
  makeBook("it-fsi-italian", "FSI Italian", "it", "Italian", "A1", "free_open", "FSI", "Free Italian course"),
  makeBook("it-dli-italian", "DLI Italian", "it", "Italian", "A1", "free_open", "DLI", "Free Italian course"),
];

/* ========================================================================= */
/* Portuguese (pt)                                                           */
/* ========================================================================= */

const PORTUGUESE_BOOKS: Coursebook[] = [
  makeBook("pt-portugues-xxi-1", "Português XXI 1", "pt", "Portuguese", "A1", "official_textbook", "Lidel", "Portuguese course level 1"),
  makeBook("pt-portugues-xxi-2", "Português XXI 2", "pt", "Portuguese", "A2", "official_textbook", "Lidel", "Portuguese course level 2"),
  makeBook("pt-portugues-xxi-3", "Português XXI 3", "pt", "Portuguese", "B1", "official_textbook", "Lidel", "Portuguese course level 3"),
  makeBook("pt-portugues-xxi-4", "Português XXI 4", "pt", "Portuguese", "B2", "official_textbook", "Lidel", "Portuguese course level 4"),
  makeBook("pt-passaporte-1", "Passaporte para Português 1", "pt", "Portuguese", "A1", "official_textbook", "Lidel", "Portuguese course level 1"),
  makeBook("pt-passaporte-2", "Passaporte para Português 2", "pt", "Portuguese", "A2", "official_textbook", "Lidel", "Portuguese course level 2"),
  makeBook("pt-passaporte-3", "Passaporte para Português 3", "pt", "Portuguese", "B1", "official_textbook", "Lidel", "Portuguese course level 3"),
  makeBook("pt-aprender-1", "Aprender Português 1", "pt", "Portuguese", "A1", "official_textbook", "Lidel", "Portuguese course level 1"),
  makeBook("pt-aprender-2", "Aprender Português 2", "pt", "Portuguese", "A2", "official_textbook", "Lidel", "Portuguese course level 2"),
  makeBook("pt-aprender-3", "Aprender Português 3", "pt", "Portuguese", "B1", "official_textbook", "Lidel", "Portuguese course level 3"),
  makeBook("pt-avenida-brasil-1", "Novo Avenida Brasil 1", "pt", "Portuguese", "A1", "official_textbook", "EPU", "Brazilian Portuguese course level 1"),
  makeBook("pt-avenida-brasil-2", "Novo Avenida Brasil 2", "pt", "Portuguese", "A2", "official_textbook", "EPU", "Brazilian Portuguese course level 2"),
  makeBook("pt-avenida-brasil-3", "Novo Avenida Brasil 3", "pt", "Portuguese", "B1", "official_textbook", "EPU", "Brazilian Portuguese course level 3"),
  // Free Open-Access
  makeBook("pt-fsi-portuguese", "FSI Portuguese", "pt", "Portuguese", "A1", "free_open", "FSI", "Free Portuguese course"),
  makeBook("pt-dli-portuguese", "DLI Portuguese", "pt", "Portuguese", "A1", "free_open", "DLI", "Free Portuguese course"),
];

/* ========================================================================= */
/* Japanese (ja)                                                             */
/* ========================================================================= */

const JAPANESE_BOOKS: Coursebook[] = [
  makeBook("ja-genki-1", "Genki I", "ja", "Japanese", "N5", "official_textbook", "The Japan Times", "Japanese course for N5"),
  makeBook("ja-genki-2", "Genki II", "ja", "Japanese", "N4", "official_textbook", "The Japan Times", "Japanese course for N4"),
  makeBook("ja-minna-shokyu-1", "Minna no Nihongo Shokyu I", "ja", "Japanese", "N5", "official_textbook", "3A Corporation", "Japanese course for N5"),
  makeBook("ja-minna-shokyu-2", "Minna no Nihongo Shokyu II", "ja", "Japanese", "N4", "official_textbook", "3A Corporation", "Japanese course for N4"),
  makeBook("ja-minna-chukyu-1", "Minna no Nihongo Chukyu I", "ja", "Japanese", "N3", "official_textbook", "3A Corporation", "Japanese course for N3"),
  makeBook("ja-minna-chukyu-2", "Minna no Nihongo Chukyu II", "ja", "Japanese", "N2", "official_textbook", "3A Corporation", "Japanese course for N2"),
  makeBook("ja-quartet-1", "Quartet I", "ja", "Japanese", "N3", "official_textbook", "3A Corporation", "Japanese course for N3"),
  makeBook("ja-quartet-2", "Quartet II", "ja", "Japanese", "N2", "official_textbook", "3A Corporation", "Japanese course for N2"),
  makeBook("ja-tobira", "Tobira", "ja", "Japanese", "N3", "official_textbook", "Kuroshio", "Japanese course for N3"),
  makeBook("ja-shin-kanzen-n4", "Shin Kanzen Master N4", "ja", "Japanese", "N4", "official_textbook", "3A Corporation", "JLPT N4 prep"),
  makeBook("ja-shin-kanzen-n3", "Shin Kanzen Master N3", "ja", "Japanese", "N3", "official_textbook", "3A Corporation", "JLPT N3 prep"),
  makeBook("ja-shin-kanzen-n2", "Shin Kanzen Master N2", "ja", "Japanese", "N2", "official_textbook", "3A Corporation", "JLPT N2 prep"),
  makeBook("ja-shin-kanzen-n1", "Shin Kanzen Master N1", "ja", "Japanese", "N1", "official_textbook", "3A Corporation", "JLPT N1 prep"),
  makeBook("ja-sou-matome-n3", "Sou Matome N3", "ja", "Japanese", "N3", "official_textbook", "Ask", "JLPT N3 prep"),
  makeBook("ja-sou-matome-n2", "Sou Matome N2", "ja", "Japanese", "N2", "official_textbook", "Ask", "JLPT N2 prep"),
  makeBook("ja-sou-matome-n1", "Sou Matome N1", "ja", "Japanese", "N1", "official_textbook", "Ask", "JLPT N1 prep"),
  // Free Open-Access
  makeBook("ja-irodori-starter", "Japan Foundation Irodori Starter", "ja", "Japanese", "A1", "free_open", "Japan Foundation", "Free Japanese course starter"),
  makeBook("ja-irodori-elementary-1", "Japan Foundation Irodori Elementary 1", "ja", "Japanese", "A2", "free_open", "Japan Foundation", "Free Japanese course elementary 1"),
  makeBook("ja-irodori-elementary-2", "Japan Foundation Irodori Elementary 2", "ja", "Japanese", "A2", "free_open", "Japan Foundation", "Free Japanese course elementary 2"),
  makeBook("ja-marugoto", "Marugoto", "ja", "Japanese", "A1", "free_open", "Japan Foundation", "Free Japanese course"),
];

/* ========================================================================= */
/* Arabic (ar)                                                               */
/* ========================================================================= */

const ARABIC_BOOKS: Coursebook[] = [
  makeBook("ar-alif-baa", "Alif Baa", "ar", "Arabic", "A1", "official_textbook", "Georgetown", "Arabic course intro/A1"),
  makeBook("ar-al-kitaab-1", "Al-Kitaab Part 1", "ar", "Arabic", "A1", "official_textbook", "Georgetown", "Arabic course A1-A2"),
  makeBook("ar-al-kitaab-2", "Al-Kitaab Part 2", "ar", "Arabic", "B1", "official_textbook", "Georgetown", "Arabic course B1"),
  makeBook("ar-al-kitaab-3", "Al-Kitaab Part 3", "ar", "Arabic", "B2", "official_textbook", "Georgetown", "Arabic course B2-C1"),
  makeBook("ar-arabiyya-bayna-yadayk-1", "Al-Arabiyya Bayna Yadayk 1", "ar", "Arabic", "A1", "official_textbook", "Madinah", "Arabic course level 1"),
  makeBook("ar-arabiyya-bayna-yadayk-2", "Al-Arabiyya Bayna Yadayk 2", "ar", "Arabic", "A2", "official_textbook", "Madinah", "Arabic course level 2"),
  makeBook("ar-arabiyya-bayna-yadayk-3", "Al-Arabiyya Bayna Yadayk 3", "ar", "Arabic", "B1", "official_textbook", "Madinah", "Arabic course level 3"),
  makeBook("ar-arabiyya-bayna-yadayk-4", "Al-Arabiyya Bayna Yadayk 4", "ar", "Arabic", "B2", "official_textbook", "Madinah", "Arabic course level 4"),
  makeBook("ar-mastering-arabic-1", "Mastering Arabic 1", "ar", "Arabic", "A1", "official_textbook", "Palgrave", "Arabic course level 1"),
  makeBook("ar-mastering-arabic-2", "Mastering Arabic 2", "ar", "Arabic", "A2", "official_textbook", "Palgrave", "Arabic course level 2"),
  makeBook("ar-kallimni-arabi", "Kallimni 'Arabi", "ar", "Arabic", "B1", "official_textbook", "Georgetown", "Arabic course B1"),
  // Free Open-Access
  makeBook("ar-madinah-arabic-1", "Madinah Arabic Book 1", "ar", "Arabic", "A1", "free_open", "Madinah", "Free Arabic course book 1"),
  makeBook("ar-madinah-arabic-2", "Madinah Arabic Book 2", "ar", "Arabic", "A2", "free_open", "Madinah", "Free Arabic course book 2"),
  makeBook("ar-madinah-arabic-3", "Madinah Arabic Book 3", "ar", "Arabic", "B1", "free_open", "Madinah", "Free Arabic course book 3"),
  makeBook("ar-fsi-arabic", "FSI Arabic", "ar", "Arabic", "A1", "free_open", "FSI", "Free Arabic course"),
  makeBook("ar-dli-arabic", "DLI Arabic", "ar", "Arabic", "A1", "free_open", "DLI", "Free Arabic course"),
];

/* ========================================================================= */
/* Complete Catalog                                                          */
/* ========================================================================= */

export const COURSEBOOK_CATALOG: CoursebookCatalog = {
  de: GERMAN_BOOKS,
  fr: FRENCH_BOOKS,
  es: SPANISH_BOOKS,
  it: ITALIAN_BOOKS,
  pt: PORTUGUESE_BOOKS,
  ja: JAPANESE_BOOKS,
  ar: ARABIC_BOOKS,
};

export function getCoursebooksByLanguage(languageCode: string): Coursebook[] {
  return COURSEBOOK_CATALOG[languageCode] || [];
}

export function getCoursebooksByLevel(languageCode: string, level: string): Coursebook[] {
  return (COURSEBOOK_CATALOG[languageCode] || []).filter((b) => b.level === level);
}

export function searchCoursebooks(query: string): Coursebook[] {
  const q = query.toLowerCase();
  const all = Object.values(COURSEBOOK_CATALOG).flat();
  return all.filter(
    (b) =>
      b.title.toLowerCase().includes(q) ||
      b.languageName.toLowerCase().includes(q) ||
      b.level.toLowerCase().includes(q) ||
      b.seriesName?.toLowerCase().includes(q),
  );
}

export function getFreeCoursebooks(languageCode: string): Coursebook[] {
  return (COURSEBOOK_CATALOG[languageCode] || []).filter((b) => b.category === "free_open");
}

export function getOfficialCoursebooks(languageCode: string): Coursebook[] {
  return (COURSEBOOK_CATALOG[languageCode] || []).filter((b) => b.category === "official_textbook");
}