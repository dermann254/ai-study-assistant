export interface DictionarySeedEntry {
  headword: string;
  reading?: string;
  partOfSpeech: string;
  cefrLevel: string;
  grammarBadge: string;
  definition: string;
  collocations: string[];
  example: string;
  exampleTranslation: string;
  category: "verb" | "noun" | "phrase" | "connector";
}

export const DICTIONARY_SEED: Record<string, DictionarySeedEntry[]> = {
  de: [
    { headword: "aufmachen", reading: "", partOfSpeech: "verb", cefrLevel: "A1", grammarBadge: "trennbar · hat aufgemacht", definition: "to open (physical objects)", collocations: ["die Tür aufmachen", "das Fenster aufmachen", "das Buch aufmachen"], example: "Kannst du die Tür aufmachen?", exampleTranslation: "Can you open the door?", category: "verb" },
    { headword: "anmachen", reading: "", partOfSpeech: "verb", cefrLevel: "A1", grammarBadge: "trennbar · hat angemacht", definition: "to turn on (electronics, power)", collocations: ["die Lampe anmachen", "den Fernseher anmachen", "die Musik anmachen"], example: "Mach die Lampe an!", exampleTranslation: "Turn on the lamp!", category: "verb" },
    { headword: "die Tür", reading: "", partOfSpeech: "noun (fem.)", cefrLevel: "A1", grammarBadge: "die Tür · pl. die Türen", definition: "door", collocations: ["die Tür aufmachen", "die Tür schließen", "an der Tür klopfen"], example: "Die Tür ist offen.", exampleTranslation: "The door is open.", category: "noun" },
    { headword: "das Fenster", reading: "", partOfSpeech: "noun (neut.)", cefrLevel: "A1", grammarBadge: "das Fenster · pl. die Fenster", definition: "window", collocations: ["das Fenster öffnen", "das Fenster schließen", "aus dem Fenster sehen"], example: "Mach das Fenster zu!", exampleTranslation: "Close the window!", category: "noun" },
    { headword: "wissen", reading: "", partOfSpeech: "verb", cefrLevel: "A1", grammarBadge: "unregelmäßig · hat gewusst", definition: "to know (facts, information)", collocations: ["ich weiß", "wissen dass", "nicht wissen"], example: "Ich weiß, dass das stimmt.", exampleTranslation: "I know that that's true.", category: "verb" },
    { headword: "kennen", reading: "", partOfSpeech: "verb", cefrLevel: "A1", grammarBadge: "regelmäßig · hat gekannt", definition: "to know (people, places)", collocations: ["jemanden kennen", "eine Stadt kennen", "kennen lernen"], example: "Ich kenne Maria gut.", exampleTranslation: "I know Maria well.", category: "verb" },
    { headword: "stellen", reading: "", partOfSpeech: "verb", cefrLevel: "A2", grammarBadge: "regelmäßig · hat gestellt", definition: "to place upright, to put", collocations: ["etwas stellen", "eine Frage stellen", "sich vorstellen"], example: "Stell die Vase auf den Tisch.", exampleTranslation: "Place the vase on the table.", category: "verb" },
    { headword: "legen", reading: "", partOfSpeech: "verb", cefrLevel: "A2", grammarBadge: "regelmäßig · hat gelegt", definition: "to lay flat, to put", collocations: ["etwas legen", "sich hinlegen", "legen auf"], example: "Leg das Buch auf den Tisch.", exampleTranslation: "Lay the book on the table.", category: "verb" },
    { headword: "nach", reading: "", partOfSpeech: "preposition", cefrLevel: "A1", grammarBadge: "Dativ · nach + Dativ", definition: "to (countries, cities, home)", collocations: ["nach Deutschland", "nach Hause", "nach links"], example: "Ich fliege nach Deutschland.", exampleTranslation: "I fly to Germany.", category: "connector" },
    { headword: "zu", reading: "", partOfSpeech: "preposition", cefrLevel: "A1", grammarBadge: "Dativ · zu + Dativ", definition: "to (people, appointments, places)", collocations: ["zu Anna", "zum Arzt", "zu Fuß"], example: "Ich gehe zu Anna.", exampleTranslation: "I go to Anna's.", category: "connector" },
    { headword: "Meiner Meinung nach", reading: "", partOfSpeech: "phrase", cefrLevel: "B1", grammarBadge: "Redemittel", definition: "in my opinion", collocations: ["Meiner Meinung nach ist...", "Meiner Meinung nach sollte..."], example: "Meiner Meinung nach ist das eine gute Idee.", exampleTranslation: "In my opinion that is a good idea.", category: "phrase" },
    { headword: "deshalb", reading: "", partOfSpeech: "conjunction", cefrLevel: "A2", grammarBadge: "V2-Position", definition: "therefore, so", collocations: ["deshalb bleibe ich", "deshalb gehe ich", "deshalb lerne ich"], example: "Es regnet, deshalb bleibe ich zu Hause.", exampleTranslation: "It's raining, so I stay home.", category: "connector" },
    { headword: "obwohl", reading: "", partOfSpeech: "conjunction", cefrLevel: "B1", grammarBadge: "Verb am Ende", definition: "although", collocations: ["obwohl der Kurs schwer ist", "obwohl es regnet", "obwohl ich müde bin"], example: "Obwohl der Kurs schwer ist, macht er Spaß.", exampleTranslation: "Although the course is difficult, it is fun.", category: "connector" },
    { headword: "trotzdem", reading: "", partOfSpeech: "adverb", cefrLevel: "B1", grammarBadge: "V2-Position", definition: "nevertheless, anyway", collocations: ["trotzdem kaufe ich", "trotzdem gehe ich", "trotzdem lerne ich"], example: "Es ist teuer. Trotzdem kaufe ich es.", exampleTranslation: "It's expensive. Nevertheless, I buy it.", category: "connector" },
  ],
  fr: [
    { headword: "savoir", reading: "", partOfSpeech: "verb", cefrLevel: "A1", grammarBadge: "irrégulier · j'ai su", definition: "to know (facts, skills)", collocations: ["je sais", "savoir que", "savoir faire"], example: "Je sais que c'est vrai.", exampleTranslation: "I know that it's true.", category: "verb" },
    { headword: "connaître", reading: "", partOfSpeech: "verb", cefrLevel: "A1", grammarBadge: "irrégulier · j'ai connu", definition: "to know (people, places)", collocations: ["connaître quelqu'un", "connaître une ville", "se connaître"], example: "Je connais Marie.", exampleTranslation: "I know Marie.", category: "verb" },
    { headword: "c'est", reading: "", partOfSpeech: "phrase", cefrLevel: "A1", grammarBadge: "description générale", definition: "it is / this is (general)", collocations: ["c'est un médecin", "c'est français", "c'est lundi"], example: "C'est un médecin.", exampleTranslation: "He's a doctor.", category: "phrase" },
    { headword: "depuis", reading: "", partOfSpeech: "preposition", cefrLevel: "A2", grammarBadge: "durée en cours", definition: "since, for (ongoing)", collocations: ["depuis 2 ans", "depuis hier", "depuis quand"], example: "J'habite ici depuis 2 ans.", exampleTranslation: "I've been living here for 2 years.", category: "connector" },
    { headword: "pendant", reading: "", partOfSpeech: "preposition", cefrLevel: "A2", grammarBadge: "durée terminée", definition: "for (completed duration)", collocations: ["pendant 2 heures", "pendant un an", "pendant le film"], example: "J'ai travaillé pendant 2 heures.", exampleTranslation: "I worked for 2 hours.", category: "connector" },
    { headword: "malgré", reading: "", partOfSpeech: "preposition", cefrLevel: "B1", grammarBadge: "préposition", definition: "despite, in spite of", collocations: ["malgré la pluie", "malgré tout", "malgré le froid"], example: "Malgré la pluie, nous sommes sortis.", exampleTranslation: "Despite the rain, we went out.", category: "connector" },
    { headword: "cependant", reading: "", partOfSpeech: "adverb", cefrLevel: "B1", grammarBadge: "adverbe", definition: "however, nevertheless", collocations: ["cependant, il", "cependant, nous", "cependant, elle"], example: "Il est fatigué. Cependant, il continue.", exampleTranslation: "He is tired. However, he continues.", category: "connector" },
    { headword: "la porte", reading: "", partOfSpeech: "noun (fem.)", cefrLevel: "A1", grammarBadge: "la porte · pl. les portes", definition: "door", collocations: ["ouvrir la porte", "fermer la porte", "frapper à la porte"], example: "La porte est ouverte.", exampleTranslation: "The door is open.", category: "noun" },
  ],
  es: [
    { headword: "ser", reading: "", partOfSpeech: "verb", cefrLevel: "A1", grammarBadge: "irregular · fui/fue", definition: "to be (permanent, identity)", collocations: ["soy", "es de", "es médico"], example: "Soy María.", exampleTranslation: "I am María.", category: "verb" },
    { headword: "estar", reading: "", partOfSpeech: "verb", cefrLevel: "A1", grammarBadge: "irregular · estuve/estuvo", definition: "to be (temporary, location)", collocations: ["estoy cansado", "está en casa", "está lloviendo"], example: "Estoy cansado.", exampleTranslation: "I am tired.", category: "verb" },
    { headword: "por", reading: "", partOfSpeech: "preposition", cefrLevel: "A2", grammarBadge: "preposición", definition: "for (cause, duration, movement)", collocations: ["por ti", "por 2 horas", "por el parque"], example: "Lo hice por ti.", exampleTranslation: "I did it for you.", category: "connector" },
    { headword: "para", reading: "", partOfSpeech: "preposition", cefrLevel: "A2", grammarBadge: "preposición", definition: "for (purpose, destination, deadline)", collocations: ["para aprender", "para Madrid", "para mañana"], example: "Estudio para aprender.", exampleTranslation: "I study to learn.", category: "connector" },
    { headword: "saber", reading: "", partOfSpeech: "verb", cefrLevel: "A1", grammarBadge: "irregular · supe", definition: "to know (facts, skills)", collocations: ["sé que", "saber nadar", "no sé"], example: "Sé que es verdad.", exampleTranslation: "I know that it's true.", category: "verb" },
    { headword: "conocer", reading: "", partOfSpeech: "verb", cefrLevel: "A1", grammarBadge: "irregular · conocí", definition: "to know (people, places)", collocations: ["conocer a alguien", "conocer un lugar", "conocerse"], example: "Conozco a María.", exampleTranslation: "I know María.", category: "verb" },
    { headword: "sin embargo", reading: "", partOfSpeech: "phrase", cefrLevel: "B1", grammarBadge: "conector", definition: "however, nevertheless", collocations: ["sin embargo, es", "sin embargo, no", "sin embargo, la"], example: "Es caro. Sin embargo, lo compro.", exampleTranslation: "It's expensive. However, I buy it.", category: "connector" },
    { headword: "la puerta", reading: "", partOfSpeech: "noun (fem.)", cefrLevel: "A1", grammarBadge: "la puerta · pl. las puertas", definition: "door", collocations: ["abrir la puerta", "cerrar la puerta", "tocar a la puerta"], example: "La puerta está abierta.", exampleTranslation: "The door is open.", category: "noun" },
  ],
  it: [
    { headword: "sapere", reading: "", partOfSpeech: "verb", cefrLevel: "A1", grammarBadge: "irregular · ho saputo", definition: "to know (facts, skills)", collocations: ["so che", "sapere nuotare", "non so"], example: "So che è vero.", exampleTranslation: "I know that it's true.", category: "verb" },
    { headword: "conoscere", reading: "", partOfSpeech: "verb", cefrLevel: "A1", grammarBadge: "irregular · ho conosciuto", definition: "to know (people, places)", collocations: ["conoscere qualcuno", "conoscere un luogo", "conoscersi"], example: "Conosco Maria.", exampleTranslation: "I know Maria.", category: "verb" },
    { headword: "essere", reading: "", partOfSpeech: "verb", cefrLevel: "A1", grammarBadge: "irregular · sono stato", definition: "to be (auxiliary for movement/state)", collocations: ["sono andato", "è diventato", "si è svegliato"], example: "Sono andato a casa.", exampleTranslation: "I went home.", category: "verb" },
    { headword: "avere", reading: "", partOfSpeech: "verb", cefrLevel: "A1", grammarBadge: "irregular · ho avuto", definition: "to have (auxiliary for transitive verbs)", collocations: ["ho mangiato", "ho lavorato", "ho visto"], example: "Ho mangiato una pizza.", exampleTranslation: "I ate a pizza.", category: "verb" },
    { headword: "ci", reading: "", partOfSpeech: "pronoun", cefrLevel: "A2", grammarBadge: "pronome", definition: "there, here; about it", collocations: ["ci vado", "ci sono", "ci penso"], example: "Ci vado domani.", exampleTranslation: "I'm going there tomorrow.", category: "connector" },
    { headword: "ne", reading: "", partOfSpeech: "pronoun", cefrLevel: "A2", grammarBadge: "pronome", definition: "of it/them, some, any", collocations: ["ne voglio due", "ne parliamo", "ne ho bisogno"], example: "Ne voglio due.", exampleTranslation: "I want two (of them).", category: "connector" },
    { headword: "tuttavia", reading: "", partOfSpeech: "adverb", cefrLevel: "B1", grammarBadge: "avverbio", definition: "however, nevertheless", collocations: ["tuttavia, è", "tuttavia, non", "tuttavia, la"], example: "È caro. Tuttavia, lo compro.", exampleTranslation: "It's expensive. However, I buy it.", category: "connector" },
    { headword: "la porta", reading: "", partOfSpeech: "noun (fem.)", cefrLevel: "A1", grammarBadge: "la porta · pl. le porte", definition: "door", collocations: ["aprire la porta", "chiudere la porta", "bussare alla porta"], example: "La porta è aperta.", exampleTranslation: "The door is open.", category: "noun" },
  ],
  pt: [
    { headword: "ser", reading: "", partOfSpeech: "verb", cefrLevel: "A1", grammarBadge: "irregular · fui/foi", definition: "to be (permanent, identity)", collocations: ["sou", "é de", "é médico"], example: "Sou Maria.", exampleTranslation: "I am Maria.", category: "verb" },
    { headword: "estar", reading: "", partOfSpeech: "verb", cefrLevel: "A1", grammarBadge: "irregular · estive/esteve", definition: "to be (temporary, location)", collocations: ["estou cansado", "está em casa", "está chovendo"], example: "Estou cansado.", exampleTranslation: "I am tired.", category: "verb" },
    { headword: "ficar", reading: "", partOfSpeech: "verb", cefrLevel: "A2", grammarBadge: "regular · fiquei/ficou", definition: "to stay, to become, to be located", collocations: ["ficou vermelho", "fica em", "ficar cansado"], example: "Ficou vermelho.", exampleTranslation: "It turned red.", category: "verb" },
    { headword: "por", reading: "", partOfSpeech: "preposition", cefrLevel: "A2", grammarBadge: "preposição", definition: "for (cause, duration, movement)", collocations: ["por você", "por 2 horas", "por o parque"], example: "Fiz por você.", exampleTranslation: "I did it for you.", category: "connector" },
    { headword: "para", reading: "", partOfSpeech: "preposition", cefrLevel: "A2", grammarBadge: "preposição", definition: "for (purpose, destination, deadline)", collocations: ["para aprender", "para São Paulo", "para amanhã"], example: "Estudo para aprender.", exampleTranslation: "I study to learn.", category: "connector" },
    { headword: "trazer", reading: "", partOfSpeech: "verb", cefrLevel: "A1", grammarBadge: "irregular · trouxe", definition: "to bring (to speaker)", collocations: ["trazer para cá", "trazer comida", "trazer documentos"], example: "Traga o livro para cá.", exampleTranslation: "Bring the book here.", category: "verb" },
    { headword: "levar", reading: "", partOfSpeech: "verb", cefrLevel: "A1", grammarBadge: "regular · levei/levou", definition: "to take (away from speaker)", collocations: ["levar para lá", "levar as crianças", "levar as malas"], example: "Leve o livro para lá.", exampleTranslation: "Take the book there.", category: "verb" },
    { headword: "no entanto", reading: "", partOfSpeech: "phrase", cefrLevel: "B1", grammarBadge: "conector", definition: "however, nevertheless", collocations: ["no entanto, é", "no entanto, não", "no entanto, a"], example: "É caro. No entanto, compro.", exampleTranslation: "It's expensive. However, I buy it.", category: "connector" },
    { headword: "a porta", reading: "", partOfSpeech: "noun (fem.)", cefrLevel: "A1", grammarBadge: "a porta · pl. as portas", definition: "door", collocations: ["abrir a porta", "fechar a porta", "bater à porta"], example: "A porta está aberta.", exampleTranslation: "The door is open.", category: "noun" },
  ],
  ja: [
    { headword: "開ける", reading: "あける", partOfSpeech: "verb (Ichidan)", cefrLevel: "N5", grammarBadge: "一段動詞 · 開けます", definition: "to open", collocations: ["ドアを開ける", "窓を開ける", "本を開ける"], example: "ドアを開けてください。", exampleTranslation: "Please open the door.", category: "verb" },
    { headword: "閉める", reading: "しめる", partOfSpeech: "verb (Ichidan)", cefrLevel: "N5", grammarBadge: "一段動詞 · 閉めます", definition: "to close", collocations: ["ドアを閉める", "窓を閉める", "本を閉める"], example: "窓を閉めてください。", exampleTranslation: "Please close the window.", category: "verb" },
    { headword: "は", reading: "wa", partOfSpeech: "particle", cefrLevel: "N5", grammarBadge: "助詞 · トピック", definition: "topic marker", collocations: ["私は", "これは", "彼は"], example: "私は学生です。", exampleTranslation: "I am a student.", category: "connector" },
    { headword: "が", reading: "ga", partOfSpeech: "particle", cefrLevel: "N5", grammarBadge: "助詞 · 主語", definition: "subject marker", collocations: ["猫がいます", "誰が", "何が"], example: "猫がいます。", exampleTranslation: "There is a cat.", category: "connector" },
    { headword: "に", reading: "ni", partOfSpeech: "particle", cefrLevel: "N5", grammarBadge: "助詞 · 場所/時間/方向", definition: "in, at, to (location, time, direction)", collocations: ["学校に行く", "7時に起きる", "机の上に"], example: "学校に行きます。", exampleTranslation: "I go to school.", category: "connector" },
    { headword: "で", reading: "de", partOfSpeech: "particle", cefrLevel: "N5", grammarBadge: "助詞 · 動作場所/手段", definition: "at, by, in (action location, means)", collocations: ["公園で遊ぶ", "バスで行く", "日本語で話す"], example: "公園で遊びます。", exampleTranslation: "I play in the park.", category: "connector" },
    { headword: "あげる", reading: "ageru", partOfSpeech: "verb (Ichidan)", cefrLevel: "N4", grammarBadge: "一段動詞 · あげます", definition: "to give (to other)", collocations: ["あげる", "〜にあげる", "〜をあげる"], example: "彼に本をあげました。", exampleTranslation: "I gave him a book.", category: "verb" },
    { headword: "もらう", reading: "morau", partOfSpeech: "verb (Godan)", cefrLevel: "N4", grammarBadge: "五段動詞 · もらいます", definition: "to receive, to get", collocations: ["もらう", "〜からもらう", "〜てもらう"], example: "彼から本をもらいました。", exampleTranslation: "I received a book from him.", category: "verb" },
    { headword: " nevertheless", reading: "shikashi", partOfSpeech: "conjunction", cefrLevel: "N3", grammarBadge: "接続詞", definition: "however, but", collocations: ["しかし", "しかし、それは", "しかし、彼は"], example: "しかし、彼は来ませんでした。", exampleTranslation: "However, he didn't come.", category: "connector" },
    { headword: "ドア", reading: "doa", partOfSpeech: "noun", cefrLevel: "N5", grammarBadge: "名詞 · ドア", definition: "door", collocations: ["ドアを開ける", "ドアを閉める", "ドアの前"], example: "ドアが開いています。", exampleTranslation: "The door is open.", category: "noun" },
  ],
  ar: [
    { headword: "كِتَاب", reading: "kitāb", partOfSpeech: "noun (masc.)", cefrLevel: "A1", grammarBadge: "مذکر · ج. كُتُب", definition: "book", collocations: ["كِتَابٌ", "قِرَاءَةُ الكِتَاب", "مَكْتَبَةُ الكِتَاب"], example: "الكِتَابُ على الطاولة.", exampleTranslation: "The book is on the table.", category: "noun" },
    { headword: "بَاب", reading: "bāb", partOfSpeech: "noun (masc.)", cefrLevel: "A1", grammarBadge: "مذکر · ج. أَبْوَاب", definition: "door", collocations: ["بَابٌ", "فتحُ الباب", "غلقُ الباب"], example: "البابُ مفتوحٌ.", exampleTranslation: "The door is open.", category: "noun" },
    { headword: "شَمْس", reading: "shams", partOfSpeech: "noun (fem.)", cefrLevel: "A1", grammarBadge: "مؤنث · ج. شُمُوس", definition: "sun", collocations: ["الشَّمس", "شُروقُ الشَّمس", "غُرُوبُ الشَّمس"], example: "الشَّمسُ مشرقةٌ.", exampleTranslation: "The sun is shining.", category: "noun" },
    { headword: "قَمَر", reading: "qamar", partOfSpeech: "noun (masc.)", cefrLevel: "A1", grammarBadge: "مذکر · ج. أَقْمَار", definition: "moon", collocations: ["القَمَر", "بدرُ القَمَر", "ضوءُ القَمَر"], example: "القَمَرُ جَميلٌ.", exampleTranslation: "The moon is beautiful.", category: "noun" },
    { headword: "هٰذَا", reading: "hādhā", partOfSpeech: "demonstrative", cefrLevel: "A1", grammarBadge: "مذکر مفرد", definition: "this (masculine)", collocations: ["هٰذَا كتابٌ", "هٰذَا بيتٌ", "هٰذَا رجلٌ"], example: "هٰذَا كتابٌ.", exampleTranslation: "This is a book.", category: "phrase" },
    { headword: "هٰذِهِ", reading: "hādhihi", partOfSpeech: "demonstrative", cefrLevel: "A1", grammarBadge: "مؤنث مفرد", definition: "this (feminine)", collocations: ["هٰذِهِ سيارةٌ", "هٰذِهِ مدرسةٌ", "هٰذِهِ فتاةٌ"], example: "هٰذِهِ سيارةٌ.", exampleTranslation: "This is a car.", category: "phrase" },
    { headword: "فِي", reading: "fī", partOfSpeech: "preposition", cefrLevel: "A1", grammarBadge: "حرف جر", definition: "in, at", collocations: ["فِي البيت", "فِي المدرسة", "فِي الحقيبة"], example: "الكتابُ فِي الحقيبة.", exampleTranslation: "The book is in the bag.", category: "connector" },
    { headword: "إِلَى", reading: "ilā", partOfSpeech: "preposition", cefrLevel: "A1", grammarBadge: "حرف جر", definition: "to, towards", collocations: ["إِلَى المدرسة", "إِلَى البيت", "من ٨ إِلَى ٩"], example: "ذهبتُ إِلَى المدرسة.", exampleTranslation: "I went to school.", category: "connector" },
    { headword: "عَلَى", reading: "ʿalā", partOfSpeech: "preposition", cefrLevel: "A1", grammarBadge: "حرف جر", definition: "on, upon", collocations: ["عَلَى الطاولة", "عَلَى الكرسي", "عَلَى الأرض"], example: "الكتابُ عَلَى الطاولة.", exampleTranslation: "The book is on the table.", category: "connector" },
    { headword: "لٰكِن", reading: "lākin", partOfSpeech: "conjunction", cefrLevel: "A2", grammarBadge: "حرف عطف", definition: "but, however", collocations: ["لٰكِن", "لٰكِنّه", "لٰكِنّها"], example: "هو متعبٌ، لٰكِنّه يعمل.", exampleTranslation: "He is tired, but he works.", category: "connector" },
  ],
};

export const DICTIONARY_CATEGORIES = ["All", "Verbs", "Nouns", "Everyday Phrases", "Exam Connectors"] as const;

export function getDictionarySeed(languageCode: string): DictionarySeedEntry[] {
  return DICTIONARY_SEED[languageCode] ?? [];
}

export function getDictionarySeedByCategory(languageCode: string, category: string): DictionarySeedEntry[] {
  const entries = getDictionarySeed(languageCode);
  if (category === "All") return entries;
  const catMap: Record<string, DictionarySeedEntry["category"]> = {
    "Verbs": "verb",
    "Nouns": "noun",
    "Everyday Phrases": "phrase",
    "Exam Connectors": "connector",
  };
  const target = catMap[category];
  if (!target) return entries;
  return entries.filter((e) => e.category === target);
}