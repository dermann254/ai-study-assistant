export interface VideoChannel {
  id: string;
  name: string;
  url: string;
  description: string;
}

export interface VideoVideo {
  videoId: string;
  title: string;
  channelName: string;
  thumbnail: string;
  level?: string;
  topic?: string;
}

/** German channels */
export const GERMAN_CHANNELS: VideoChannel[] = [
  { id: "dw-nicos-weg", name: "Deutsche Welle - Nicos Weg", url: "https://www.dw.com/en/nicos-weg/s-5466", description: "German course A1-B1 with video episodes" },
  { id: "easy-german", name: "Easy German", url: "https://www.easygerman.com", description: "Street interviews with subtitles in German and English" },
  { id: "anja-german", name: "Learn German with Anja", url: "https://www.youtube.com/@LearnGermanwithAnja", description: "German lessons for A1-B2 levels" },
];

/** YouTube channel IDs per language (Easy Languages channels) */
export const GERMAN_CHANNEL_ID: string = "UCbxb2fqe9oNgglAoYqsYOtQ";  // Easy German

export const FRENCH_CHANNEL_ID: string = "UCoUWq2QawqdC3-nRXKk-JUw";  // Easy French

export const SPANISH_CHANNEL_ID: string = "UCAL4AMMMXKxHDu3FqZV6CbQ";  // Easy Spanish

export const ITALIAN_CHANNEL_ID: string = "UChpDG_WQkf_2tgLUr9xTR0g";  // Easy Italian

export const ARABIC_CHANNEL_ID: string = "UCb235Y4KE9oKSEl6BEAGUGA";  // Easy Arabic

export const JAPANESE_CHANNEL_ID: string = "UC0ox9NuTHYeRys63yZpBFuA";  // JapanesePod101

export const PORTUGUESE_CHANNEL_ID: string = "UCkYQyvc_i9hXEo4xic9Hh2g";  // Easy Portuguese

/** French channels */
export const FRENCH_CHANNELS: VideoChannel[] = [
  { id: "easy-french", name: "Easy French", url: "https://www.easyfrench.fr", description: "Street interviews with French and English subtitles" },
  { id: "francais-authentique", name: "Français Authentique", url: "https://www.francaisauthentique.com", description: "Authentic French learning with natural speech" },
  { id: "inner-french", name: "InnerFrench", url: "https://www.innerfrench.com", description: "Comprehensible input for B1-B2 learners" },
];

/** Spanish channels */
export const SPANISH_CHANNELS: VideoChannel[] = [
  { id: "easy-spanish", name: "Easy Spanish", url: "https://www.easyspanish.org", description: "Street Spanish with subtitles" },
  { id: "dreaming-spanish", name: "Dreaming Spanish", url: "https://www.dreamingspanish.com", description: "Story-based Spanish learning" },
  { id: "juan", name: "Español con Juan", url: "https://www.youtube.com/@EspañolConJuan", description: "Spanish lessons with Juan" },
];

/** Italian channels */
export const ITALIAN_CHANNELS: VideoChannel[] = [
  { id: "easy-italian", name: "Easy Italian", url: "https://www.easyitalian.org", description: "Street Italian with subtitles" },
  { id: "lucrezia", name: "Learn Italian with Lucrezia", url: "https://www.youtube.com/@LearnItalianwithLucrezia", description: "Italian lessons for all levels" },
  { id: "automatico", name: "Italiano Automatico", url: "https://www.italianoautomatico.com", description: "Comprehensible input method" },
];

/** Portuguese channels */
export const PORTUGUESE_CHANNELS: VideoChannel[] = [
  { id: "easy-portuguese", name: "Easy Portuguese", url: "https://www.easyportuguese.com", description: "Brazilian Portuguese street interviews" },
  { id: "leo-portuguese", name: "Portuguese With Leo", url: "https://www.portuguesewithleo.com", description: "Learn Portuguese with Leo" },
  { id: "brazilian-school", name: "Speaking Brazilian Language School", url: "https://www.speakingbrazilian.com", description: "Brazilian Portuguese courses" },
];

/** Japanese channels */
export const JAPANESE_CHANNELS: VideoChannel[] = [
  { id: "comprehensible-japanese", name: "Comprehensible Japanese", url: "https://www.comprehensiblejapanese.com", description: "Comprehensible input for Japanese learners" },
  { id: "sambon-juku", name: "Sambon Juku", url: "https://www.youtube.com/@SambonJuku", description: "Japanese lessons (N5-N1 levels)" },
  { id: "easy-japanese", name: "Easy Japanese", url: "https://www.japanesepod101.com/lessons/easy-japanese/", description: "Basic Japanese for beginners" },
];

/** Arabic channels */
export const ARABIC_CHANNELS: VideoChannel[] = [
  { id: "easy-arabic", name: "Easy Arabic", url: "https://www.easyarabic.com", description: "Modern Standard Arabic street interviews" },
  { id: "maha-arabic", name: "Learn Arabic with Maha", url: "https://www.youtube.com/@LearnArabicwithMaha", description: "Arabic lessons MSA and dialect" },
  { id: "al-jazeera-learning", name: "Al Jazeera Learning Arabic", url: "https://www.aljazeera.com/learnarabic", description: "Arabic learning resources" },
];

/** All 7 languages */
export const ALL_7_LANGUAGE_CHANNELS: Record<string, VideoChannel[]> = {
  de: GERMAN_CHANNELS,
  fr: FRENCH_CHANNELS,
  es: SPANISH_CHANNELS,
  it: ITALIAN_CHANNELS,
  pt: PORTUGUESE_CHANNELS,
  ja: JAPANESE_CHANNELS,
  ar: ARABIC_CHANNELS,
};

/** No hardcoded starter videos - all videos come from live search */
export const ALL_7_LANGUAGE_STARTERS: Record<string, VideoVideo[]> = {
  de: [],
  fr: [],
  es: [],
  it: [],
  pt: [],
  ja: [],
  ar: [],
};
