export const LEVELS = ["A1", "A2", "B1", "B2", "C1", "C2"] as const;
export type Level = (typeof LEVELS)[number];

export const TEASE_LEVELS = ["soft", "playful", "spicy"] as const;
export type Tease = (typeof TEASE_LEVELS)[number];

export type SessionMode = "free" | "materials" | "review";

export interface Language {
  code: string;
  name: string;
  nativeName: string;
  /** BCP-47 locale for speech recognition and the device voice. */
  locale: string;
  /** Locale understood by NVIDIA Magpie TTS, or null when it is not covered. */
  magpieLocale: string | null;
  /** Flag-inspired color theme tokens for dynamic UI theming. */
  theme?: {
    primary: string;
    primaryText: string;
    secondary: string;
    accentSoft: string;
    borderAccent: string;
  };
  /** Hero card sample correction phrases for this language. */
  heroSample?: {
    wrongPhrase: string;
    correctPhrase: string;
    dir?: "ltr" | "rtl";
  };
}

export interface LanguageRef {
  code: string;
  name: string;
  locale: string | null;
}

export interface Settings {
  languageCode: string;
  customLanguage: string;
  customLocale: string;
  level: Level;
  tease: Tease;
}

export interface Correction {
  said: string;
  fix: string;
  why: string;
}

export interface HistoryItem {
  role: "user" | "assistant";
  text: string;
}

export interface MaterialBrief {
  sourceTitle: string;
  topicTitle: string;
  text: string;
  /** Materials are German in v1; this pins the practice session language. */
  languageCode?: string;
}

export interface TurnContext {
  language: LanguageRef;
  level: Level;
  tease: Tease;
  mode: SessionMode;
  brief?: MaterialBrief;
  history: HistoryItem[];
  retryTarget?: string | null;
  reviewTarget?: string | null;
  opening?: boolean;
  nativeLanguage?: string;
}

export interface TutorTurn {
  reply: string;
  replyEnglish: string;
  corrections: Correction[];
  retryTarget: string | null;
  reviewCorrect?: boolean;
}

export type TtsKind = "magpie" | "browser" | "none";
export type TtsFallback = "magpie_unavailable" | null;

export interface TurnResponse extends TutorTurn {
  transcript: string | null;
  audio: string | null;
  tts: TtsKind;
  ttsVoice: string | null;
  ttsFallback: TtsFallback;
  timings: { brainMs: number; speakMs: number };
}

export interface SpeakRequest {
  text: string;
  language: LanguageRef;
}

export interface SpeakResponse {
  audio: string | null;
  tts: TtsKind;
  ttsVoice: string | null;
  ttsFallback: TtsFallback;
}

export interface ApiError {
  error: { code: string; message: string; retryable?: boolean };
}

export type SourceStatus = "ready" | "needs_ocr" | "unclear";

export type LibrarySection = "A1" | "A2" | "B1" | "B2" | "C1-C2" | "Reference & Grammar";

export interface CompanionAudio {
  folder: string;
  trackCount: number;
  playableCount: number;
}

export interface Topic {
  id: string;
  title: string;
  sourceId: string;
  preview: string;
  text: string;
  pageStart: number;
  pageEnd: number;
  images?: string[];
}

export interface LibrarySource {
  id: string;
  title: string;
  level: string | null;
  kind: string;
  status: SourceStatus;
  pageCount: number;
  topicCount: number;
  topics: Topic[];
  file?: string;
  section?: LibrarySection;
  sublevel?: string | null;
  order?: number;
  badges?: string[];
  audio?: CompanionAudio | null;
  cover?: string | null;
  sizeBytes?: number;
  // Internal storage hints (not for display)
  filePath?: string;
  audioFolderPath?: string;
  ownerUserId?: string | null;
  scope?: string;
  targetLanguage?: string;
  languageCode?: string | null;
  cefrLevel?: string | null;
  seriesName?: string;
  category?: string;
}

export interface LibraryData {
  generatedAt: string;
  sources: LibrarySource[];
}

export interface SourceSummary {
  id: string;
  title: string;
  level: string | null;
  status: SourceStatus;
  topicCount: number;
  topics: Topic[];
  pageCount: number;
  kind: string;
  file?: string;
  section?: LibrarySection;
  sublevel?: string | null;
  order?: number;
  badges?: string[];
  audio?: CompanionAudio | null;
  cover?: string | null;
  sizeBytes?: number;
  filePath?: string;
  audioFolderPath?: string;
  ownerUserId?: string | null;
  scope?: string;
  targetLanguage?: string;
  languageCode?: string | null;
  cefrLevel?: string | null;
  seriesName?: string;
  category?: string;
}

export interface TopicSummary {
  id: string;
  sourceId: string;
  sourceTitle: string;
  title: string;
  preview: string;
  images?: string[];
  pageStart?: number;
  pageEnd?: number;
  sourceLevel?: string | null;
  sourceSection?: LibrarySection;
  cover?: string | null;
  badges?: string[];
  sourceStatus?: SourceStatus;
  sourcePageCount?: number;
}

export interface LibraryResponse {
  sources: SourceSummary[];
  topics: TopicSummary[];
}

export interface MaterialAudioTrack {
  index: number;
  name: string;
  group: string;
  ext: string;
  playable: boolean;
  track: number;
  cd: number | null;
  url: string;
}

export interface StudyGuideVocabulary {
  german: string;
  english: string;
}

export interface StudyGuidePhrase {
  german: string;
  english: string;
}

export interface StudyGuideDialogueLine {
  speaker: string;
  line: string;
  translation?: string;
}

export interface StudyGuideQuizQuestion {
  question: string;
  options: string[];
  answerIndex: number;
  explanation: string;
}

export interface StudyGuideContent {
  title: string;
  summary: string;
  keyTakeaways: string[];
  vocabulary: StudyGuideVocabulary[];
  phrases: StudyGuidePhrase[];
  grammarRules: string[];
  grammarExplanation: string;
  examFocus: {
    memorize: string[];
    skim: string[];
    why: string;
  };
  dialogue: StudyGuideDialogueLine[];
  quiz: StudyGuideQuizQuestion[];
}

export interface StudyGuideResponse {
  ok: boolean;
  sourceId: string;
  page: number;
  mode: "guide" | "grammar" | "quiz" | string;
  pageText: string;
  textSource: "native" | "ocr" | "none";
  needsOcr: boolean;
  audio_tracks?: { exercise: string; cd: number; track: number }[];
  warning?: string;
  guide?: Partial<StudyGuideContent>;
  grammar?: {
    explanation: string;
    rules: string[];
    examples: string[];
  };
  error?: { code: string; message: string; retryable?: boolean };
}

export interface ReviewCard {
  id: string;
  languageCode: string | null;
  languageName: string;
  locale: string | null;
  said: string;
  fix: string;
  why: string;
  source: "free" | "materials" | "dictionary";
  materialTitle?: string;
  createdAt: number;
  dueAt: number;
  intervalDays: number;
  successes: number;
}

export interface NewCardInput {
  languageCode: string | null;
  languageName: string;
  locale: string | null;
  said: string;
  fix: string;
  why: string;
  source: "free" | "materials" | "dictionary";
  materialTitle?: string;
}
