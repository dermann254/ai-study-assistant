// Language-neutral configuration for the Community page.
// Switching targetLanguage dynamically updates every lounge name, voice room,
// AI partner persona, icebreaker prompt, and special-character chip.

export interface AIPartner {
  id: string;
  name: string;
  level: string;
  mention: string;
}

export interface CommunityLanguageConfig {
  serverName: string;
  voiceLounges: string[];
  aiPartners: AIPartner[];
  icebreaker: { target: string; en: string };
  specialChars: string[];
}

export const COMMUNITY_CONFIG: Record<string, CommunityLanguageConfig> = {
  de: {
    serverName: 'DE LOUNGE',
    voiceLounges: ['Café Stammtisch', 'B1/B2 Speaking Club'],
    aiPartners: [
      { id: 'anna', name: 'Anna M.', level: 'B1', mention: '@Anna' },
      { id: 'marco', name: 'Marco K.', level: 'A2', mention: '@Marco' },
      { id: 'sophie', name: 'Sophie L.', level: 'B2', mention: '@Sophie' },
    ],
    icebreaker: {
      target: 'Was war das Beste, das dir diese Woche passiert ist?',
      en: 'What was the best thing that happened to you this week?',
    },
    specialChars: ['ä', 'ö', 'ü', 'ß', 'Ä', 'Ö', 'Ü'],
  },
  fr: {
    serverName: 'FR LOUNGE',
    voiceLounges: ['Café de Paris', 'Pratique Orale'],
    aiPartners: [
      { id: 'camille', name: 'Camille D.', level: 'B1', mention: '@Camille' },
      { id: 'lucas', name: 'Lucas B.', level: 'A2', mention: '@Lucas' },
      { id: 'chloe', name: 'Chloé R.', level: 'B2', mention: '@Chloé' },
    ],
    icebreaker: {
      target: "Quelle est la meilleure chose qui te soit arrivée cette semaine ?",
      en: 'What was the best thing that happened to you this week?',
    },
    specialChars: ['é', 'è', 'ê', 'à', 'ç', 'ô', 'ù'],
  },
  es: {
    serverName: 'ES LOUNGE',
    voiceLounges: ['Charla en el Café', 'Práctica Conversacional'],
    aiPartners: [
      { id: 'sofia', name: 'Sofía G.', level: 'B1', mention: '@Sofía' },
      { id: 'mateo', name: 'Mateo R.', level: 'A2', mention: '@Mateo' },
      { id: 'valentina', name: 'Valentina M.', level: 'B2', mention: '@Valentina' },
    ],
    icebreaker: {
      target: '¿Qué fue lo mejor que te pasó esta semana?',
      en: 'What was the best thing that happened to you this week?',
    },
    specialChars: ['á', 'é', 'í', 'ó', 'ú', 'ñ', '¿', '¡'],
  },
  it: {
    serverName: 'IT LOUNGE',
    voiceLounges: ['Pausa Caffè', 'Chiacchiere in Italiano'],
    aiPartners: [
      { id: 'giulia', name: 'Giulia R.', level: 'B1', mention: '@Giulia' },
      { id: 'lorenzo', name: 'Lorenzo B.', level: 'A2', mention: '@Lorenzo' },
      { id: 'chiara', name: 'Chiara F.', level: 'B2', mention: '@Chiara' },
    ],
    icebreaker: {
      target: 'Qual è stata la cosa più bella che ti è successa questa settimana?',
      en: 'What was the best thing that happened to you this week?',
    },
    specialChars: ['à', 'è', 'é', 'ì', 'ò', 'ù'],
  },
  pt: {
    serverName: 'PT LOUNGE',
    voiceLounges: ['Bate-Papo Café', 'Conversação Livre'],
    aiPartners: [
      { id: 'beatriz', name: 'Beatriz S.', level: 'B1', mention: '@Beatriz' },
      { id: 'lucas', name: 'Lucas O.', level: 'A2', mention: '@Lucas' },
      { id: 'mariana', name: 'Mariana C.', level: 'B2', mention: '@Mariana' },
    ],
    icebreaker: {
      target: 'Qual foi a melhor coisa que aconteceu com você esta semana?',
      en: 'What was the best thing that happened to you this week?',
    },
    specialChars: ['ã', 'õ', 'ç', 'á', 'é', 'ê', 'ó'],
  },
  ja: {
    serverName: 'JA LOUNGE',
    voiceLounges: ['日本語カフェ (Japanese Café)', 'フリートーク (Free Talk)'],
    aiPartners: [
      { id: 'yuki', name: 'Yuki T.', level: 'N4/B1', mention: '@Yuki' },
      { id: 'kenji', name: 'Kenji S.', level: 'N5/A2', mention: '@Kenji' },
      { id: 'aoi', name: 'Aoi M.', level: 'N3/B2', mention: '@Aoi' },
    ],
    icebreaker: {
      target: '今週あった一番良かったことは何ですか？',
      en: 'What was the best thing that happened to you this week?',
    },
    specialChars: ['。', '、', '「', '」', '〜'],
  },
  ar: {
    serverName: 'AR LOUNGE',
    voiceLounges: ['مقهى المحادثة (Conversation Café)', 'نادي النطق (Speaking Club)'],
    aiPartners: [
      { id: 'layla', name: 'Layla H.', level: 'B1', mention: '@Layla' },
      { id: 'omar', name: 'Omar K.', level: 'A2', mention: '@Omar' },
      { id: 'nadia', name: 'Nadia Z.', level: 'B2', mention: '@Nadia' },
    ],
    icebreaker: {
      target: 'ما هو أفضل شيء حدث لك هذا الأسبوع؟',
      en: 'What was the best thing that happened to you this week?',
    },
    specialChars: ['،', '؟', '؛', 'ء', 'أ', 'إ'],
  },
};

export const DEFAULT_TEXT_CHANNELS = [
  { id: 'general-chat', label: 'general-chat', desc: 'Everyday live conversation' },
  { id: 'daily-icebreaker', label: 'daily-icebreaker', desc: 'Topic of the day' },
  { id: 'grammar-clinic', label: 'grammar-clinic', desc: 'Sentence checks & tips' },
  { id: 'culture-and-media', label: 'culture-and-media', desc: 'Radio, podcasts & history' },
];

export function getCommunityConfig(language: string): CommunityLanguageConfig {
  return COMMUNITY_CONFIG[language] || COMMUNITY_CONFIG.de;
}
