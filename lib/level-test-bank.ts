export interface PlacementQuestion {
  id: number;
  level: "A1" | "A2" | "B1" | "B2";
  topic: string;
  question: string;
  options: string[];
  answerIndex: number;
}

/* ---------- German (de) ---------- */
const GERMAN_QUESTIONS: PlacementQuestion[] = [
  { id: 1, level: "A1", topic: "Verbs · present tense", question: "Ich ____ einen Kaffee.", options: ["trinke", "trinkst", "trinkt", "trinken"], answerIndex: 0 },
  { id: 2, level: "A1", topic: "Articles", question: "____ Tisch ist frei.", options: ["Der", "Die", "Das", "Den"], answerIndex: 0 },
  { id: 3, level: "A2", topic: "Perfect tense with sein", question: "Wir ____ gestern ins Kino gegangen.", options: ["sind", "waren", "ist", "hat"], answerIndex: 0 },
  { id: 4, level: "A2", topic: "Modal verbs", question: "Ich muss jetzt ____.", options: ["schlafen", "schlafe", "schläfst", "schläft"], answerIndex: 0 },
  { id: 5, level: "B1", topic: "Konjunktiv II", question: "Wenn ich Zeit hätte, ____ ich nach Berlin fahren.", options: ["würde", "werde", "will", "möchte"], answerIndex: 0 },
  { id: 6, level: "B1", topic: "Relative pronouns", question: "Das ist der Mann, ____ ich gestern getroffen habe.", options: ["den", "dem", "der", "dessen"], answerIndex: 0 },
  { id: 7, level: "B2", topic: "Prepositions with genitive", question: "Trotz des Regens ____ wir spazieren gegangen.", options: ["sind", "waren", "ist", "hat"], answerIndex: 0 },
  { id: 8, level: "B2", topic: "Konjunktiv II · advice", question: "An deiner Stelle ____ ich mir mehr Zeit nehmen.", options: ["würde", "wurde", "wird", "werde"], answerIndex: 0 },
  { id: 9, level: "A2", topic: "Opposites", question: "Das Gegenteil von teuer ist ____.", options: ["billig", "groß", "alt", "schnell"], answerIndex: 0 },
  { id: 10, level: "B1", topic: "Present tense with seit", question: "Ich ____ seit zwei Stunden auf den Bus und stehe immer noch hier.", options: ["warte", "wartest", "wartet", "warten"], answerIndex: 0 },
];

/* ---------- French (fr) ---------- */
const FRENCH_QUESTIONS: PlacementQuestion[] = [
  { id: 1, level: "A1", topic: "Present · -er verbs", question: "Je ____ un café.", options: ["prends", "prend", "prenons", "prenez"], answerIndex: 0 },
  { id: 2, level: "A1", topic: "Definite articles", question: "____ table est libre.", options: ["La", "Le", "Les", "Un"], answerIndex: 0 },
  { id: 3, level: "A2", topic: "Passé composé", question: "Hier, nous ____ au cinéma.", options: ["sommes allés", "avons allé", "sommes allé", "allons"], answerIndex: 0 },
  { id: 4, level: "A2", topic: "Direct object pronouns", question: "Je vois Marie. Je ____ vois.", options: ["la", "le", "les", "lui"], answerIndex: 0 },
  { id: 5, level: "B1", topic: "Imparfait", question: "Quand j'étais petit, je ____ souvent au parc.", options: ["jouais", "joue", "jouerai", "ai joué"], answerIndex: 0 },
  { id: 6, level: "B1", topic: "Subjonctif", question: "Il faut que tu ____ plus attentif.", options: ["sois", "es", "seras", "étais"], answerIndex: 0 },
  { id: 7, level: "B2", topic: "Plus-que-parfait", question: "Elle a dit qu'elle ____ déjà mangé.", options: ["avait", "a", "aurait", "était"], answerIndex: 0 },
  { id: 8, level: "B2", topic: "Gérondif", question: "Il apprend le français ____ écoutant la radio.", options: ["en", "à", "par", "pour"], answerIndex: 0 },
  { id: 9, level: "A2", topic: "Opposites", question: "Le contraire de cher est ____.", options: ["bon marché", "grand", "vieux", "rapide"], answerIndex: 0 },
  { id: 10, level: "B1", topic: "Depuis", question: "J'habite à Lyon ____ trois ans.", options: ["depuis", "pendant", "il y a", "pour"], answerIndex: 0 },
];

/* ---------- Spanish (es) ---------- */
const SPANISH_QUESTIONS: PlacementQuestion[] = [
  { id: 1, level: "A1", topic: "Presente · verbos -ar", question: "Yo ____ un café.", options: ["tomo", "tomas", "toma", "tomamos"], answerIndex: 0 },
  { id: 2, level: "A1", topic: "Artículos definidos", question: "____ mesa está libre.", options: ["La", "El", "Los", "Un"], answerIndex: 0 },
  { id: 3, level: "A2", topic: "Pretérito indefinido", question: "Ayer ____ al cine con mis amigos.", options: ["fui", "voy", "iba", "iré"], answerIndex: 0 },
  { id: 4, level: "A2", topic: "Ser vs estar", question: "María ____ cansada hoy.", options: ["está", "es", "ser", "hay"], answerIndex: 0 },
  { id: 5, level: "B1", topic: "Pretérito imperfecto", question: "Cuando era niño, ____ mucho al parque.", options: ["jugaba", "juego", "jugaré", "jugué"], answerIndex: 0 },
  { id: 6, level: "B1", topic: "Subjuntivo", question: "Es importante que ____ todos los días.", options: ["estudies", "estudias", "estudiarás", "estudiabas"], answerIndex: 0 },
  { id: 7, level: "B2", topic: "Pluscuamperfecto", question: "Dijo que ya ____ comido.", options: ["había", "ha", "habría", "era"], answerIndex: 0 },
  { id: 8, level: "B2", topic: "Condicional", question: "Si tuviera tiempo, ____ a España.", options: ["viajaría", "viajo", "viajaré", "viajaba"], answerIndex: 0 },
  { id: 9, level: "A2", topic: "Opposites", question: "Lo contrario de caro es ____.", options: ["barato", "grande", "viejo", "rápido"], answerIndex: 0 },
  { id: 10, level: "B1", topic: "Por vs para", question: "Este regalo es ____ ti.", options: ["para", "por", "de", "a"], answerIndex: 0 },
];

/* ---------- Japanese (ja) - fallback ---------- */
const JAPANESE_QUESTIONS: PlacementQuestion[] = [
  { id: 1, level: "A1", topic: "Particles · wa/ga", question: "私はコーヒー ____.", options: ["を", "が", "に", "へ"], answerIndex: 1 },
  { id: 2, level: "A1", topic: "Counts & classifiers", question: "本 ___ 一冊。", options: ["は", "が", "を", "です"], answerIndex: 0 },
  { id: 3, level: "A2", topic: "Te-form", question: "雨ですから、___ 行きます。", options: ["それ", "ですから", "いいえ", "すみません"], answerIndex: 1 },
  { id: 4, level: "A2", topic: "Potential form", question: "この本は 読めますか。", options: ["できます", "します", "あります", "わかります"], answerIndex: 0 },
  { id: 5, level: "B1", topic: "Verb conjugation", question: "行きます → 行き ____.", options:["ません", "ましょう", "ました", "できます"], answerIndex: 0 },
  { id: 6, level: "B1", topic: "Time expressions", question: "昨日 ___ 映画を観ました。", options: ["は", "が", "を", "へ"], answerIndex: 0 },
  { id: 7, level: "B2", topic: "Polite forms", question: "すみません、___ わかりません。", options: ["私は", "それは", "ごめんなさい", "教えて"], answerIndex: 3 },
  { id: 8, level: "B2", topic: "Keigo · sonkeigo", question: "先生に___ ください。", options: ["言われます", "ください", "申し上げます", "申し入れます"], answerIndex: 1 },
  { id: 9, level: "A2", topic: "Negative forms", question: "食べ ___ です。", options: ["ない", "ないです", "ありません", "で"], answerIndex: 0 },
  { id: 10, level: "B1", topic: "Topic-comment", question: "日本人は ___ が 好きです。", options: ["の", "は", "が", "を"], answerIndex: 1 },
];

/* ---------- Arabic (ar) - fallback ---------- */
const ARABIC_QUESTIONS: PlacementQuestion[] = [
  { id: 1, level: "A1", topic: "Definite article", question: "____ الكتاب على المائدة.", options: ["ال", "ب", "ك", "في"], answerIndex: 0 },
  { id: 2, level: "A1", topic: "Personal pronouns", question: "أنا ___ طالب.", options: ["مدرس", "طالبة", "طالب", "معلم"], answerIndex: 2 },
  { id: 3, level: "A2", topic: "Dual form", question: "اثنان ___ معاً.", options: ["يكونان", "يكونان", "اثنان", "اثنان"], answerIndex: 0 },
  { id: 4, level: "A2", topic: "Verb conjugation", question: "أنا أقرأ ___.", options: ["كتاب", "كتب", "أقرأ", "يقرأ"], answerIndex: 2 },
  { id: 5, level: "B1", topic: "Prepositions", question: "ذهب المدرسة ___.", options: ["إلى", "من", "عن", "مع"], answerIndex: 0 },
  { id: 6, level: "B1", topic: "Possessive", question: "هذا قلم ___.", options: ["ي", "ك", "لي", "يا"], answerIndex: 2 },
  { id: 7, level: "B2", topic: "Future tense", question: "سأذهب ___ المدرسة غداً.", options: ["إلى", "من", "عن", "مع"], answerIndex: 0 },
  { id: 8, level: "B2", topic: "Conditional", question: "لو الرياح كانت __، انطلق الشراع.", options: ["عنيفة", "هدية", "ثقيلة", "طيبة"], answerIndex: 0 },
  { id: 9, level: "A2", topic: "Negation", question: "لا ___ ماء.", options: ["وجد", "وجدت", "وجدنا", "وجدت"], answerIndex: 0 },
  { id: 10, level: "B1", topic: "Question words", question: "مَن ___ هذا الكتاب؟", options: ["لل", "للذين", "للذي", "للتي"], answerIndex: 2 },
];

/* ---------- Generic English-level bank (neutral fallback) ---------- */
const GENERIC_QUESTIONS: PlacementQuestion[] = [
  { id: 1, level: "A1", topic: "Verb · to be", question: "I ____ a student.", options: ["am", "is", "are", "be"], answerIndex: 0 },
  { id: 2, level: "A1", topic: "Articles", question: "____ apple is on the table.", options: ["An", "A", "The", "Some"], answerIndex: 0 },
  { id: 3, level: "A2", topic: "Past tense", question: "Yesterday I ____ to the store.", options: ["went", "go", "gone", "going"], answerIndex: 0 },
  { id: 4, level: "A2", topic: "Modal verbs", question: "You ____ wear a seatbelt.", options: ["must", "can", "may", "will"], answerIndex: 0 },
  { id: 5, level: "B1", topic: "Conditionals", question: "If I had time, I ____ travel.", options: ["would", "will", "should", "could"], answerIndex: 0 },
  { id: 6, level: "B1", topic: "Relative pronouns", question: "The book ____ I read was good.", options: ["that", "which", "who", "whom"], answerIndex: 0 },
  { id: 7, level: "B2", topic: "Passive voice", question: "The letter ____ written yesterday.", options: ["was", "is", "has been", "had been"], answerIndex: 0 },
  { id: 8, level: "B2", topic: "Phrasal verbs", question: "Please ____ up the phone.", options: ["pick", "take", "hang", "call"], answerIndex: 0 },
  { id: 9, level: "A2", topic: "Opposites", question: "The opposite of happy is ____.", options: ["sad", "glad", "mad", "bad"], answerIndex: 0 },
  { id: 10, level: "B1", topic: "Present perfect", question: "I ____ here since 2020.", options: ["have lived", "lived", "live", "am living"], answerIndex: 0 },
];

/* ---------- Record lookup ---------- */
const LEVEL_TEST_BANK: Record<string, PlacementQuestion[]> = {
  de: GERMAN_QUESTIONS,
  fr: FRENCH_QUESTIONS,
  es: SPANISH_QUESTIONS,
  ja: JAPANESE_QUESTIONS,
  ar: ARABIC_QUESTIONS,
};

/* ---------- Fallback: return generic English bank ---------- */
export function getLevelTestQuestions(languageCode: string): PlacementQuestion[] {
  const questions = LEVEL_TEST_BANK[languageCode];
  if (questions && questions.length > 0) return questions;
  return GENERIC_QUESTIONS;
}

/* ---------- Randomize order (keeps answerIndex valid per question) ---------- */
export function levelFromScore(score: number): "A1" | "A2" | "B1" | "B2" {
  if (score <= 3) return "A1";
  if (score <= 6) return "A2";
  if (score <= 8) return "B1";
  return "B2";
}

export function levelLabel(level: string): string {
  const labels: Record<string, string> = {
    A1: "Beginner",
    A2: "Elementary",
    B1: "Intermediate",
    B2: "Upper intermediate",
  };
  return labels[level] ?? level;
}

export function shuffleQuestions(questions: PlacementQuestion[]): PlacementQuestion[] {
  const shuffled = [...questions];
  for (let i = shuffled.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled;
}