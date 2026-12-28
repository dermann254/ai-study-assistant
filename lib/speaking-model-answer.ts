import type { MockExamPaper } from "@/types/mock-exam";

export interface SpeakingModelAnswerInput {
  part: 1 | 2;
  speaking: MockExamPaper["sections"]["speaking"];
  languageCode: string;
  level: string;
}

function normCode(code: string): string {
  const lower = (code || "").toLowerCase();
  if (lower.startsWith("fr")) return "fr";
  if (lower.startsWith("es")) return "es";
  if (lower.startsWith("it")) return "it";
  if (lower.startsWith("pt")) return "pt";
  if (lower.startsWith("ja")) return "ja";
  if (lower.startsWith("ar")) return "ar";
  if (lower.startsWith("de")) return "de";
  return lower;
}

function part1Intro(code: string): string {
  const intros: Record<string, string> = {
    de: "Guten Tag! Gerne plane ich das mit Ihnen.",
    fr: "Bonjour ! Je veux bien préparer cette tâche avec vous.",
    es: "¡Hola! Claro que sí, podemos preparar esta tarea juntos.",
    it: "Buongiorno! Con piacere preparo questa attività con voi.",
    pt: "Bom dia! Com prazer, preparo esta tarefa com vocês.",
    ja: "こんにちは！一緒にこの課題を準備しましょう。",
    ar: "مرحبًا! يسعدني مساعدتك في تحضير هذه المهمة معًا.",
  };
  return intros[code] ?? "Let's prepare this task together.";
}

function part1Body(code: string): string {
  const bodies: Record<string, string> = {
    de: "Zuerst schlage ich vor, dass wir einen Tag und einen Treffpunkt festlegen. Wir könnten uns zum Beispiel am Samstag um fünfzehn Uhr am Bahnhof treffen. Was halten Sie davon? Danach können wir besprechen, wer was mitbringt und wen wir noch einladen. Ich kann gerne Getränke und etwas zu essen organisieren. Meiner Meinung nach sollten wir alles gemeinsam entscheiden. Sind Sie damit einverstanden?",
    fr: "D'abord, je propose de fixer un jour et un lieu précis. Par exemple, nous pourrions nous retrouver samedi à quinze heures devant la gare. Qu'en pensez-vous ? Ensuite, je peux m'occuper des boissons et de la nourriture. Nous pourrions aussi inviter quelques amis. À mon avis, il faut décider ensemble pour que tout le monde soit content. Tu es d'accord ?",
    es: "Primero, propongo decidir el día y el lugar. Por ejemplo, podríamos quedar el sábado a las cinco delante de la estación. ¿Qué te parece? Después, yo puedo encargarme de las bebidas y de la comida. También podríamos invitar a algunos amigos. En mi opinión, debemos decidirlo entre todos para que todos estén contentos. ¿Estás de acuerdo?",
    it: "Per prima cosa, propongo di fissare un giorno e un luogo precisi. Per esempio, potremmo incontrarci sabato alle quindici davanti alla stazione. Che ne pensi? Dopo, posso occuparmi delle bevande e del cibo. Potremmo anche invitare alcuni amici. Secondo me, dobbiamo decidere insieme perché tutti siano contenti. Sei d'accordo?",
    pt: "Primeiro, proponho definir um dia e um local precisos. Por exemplo, poderíamos nos encontrar sábado às quinze horas em frente à estação. O que você acha? Depois, posso ficar responsável pelas bebidas e pela comida. Também poderíamos convidar alguns amigos. Na minha opinião, devemos decidir juntos para que todos fiquem contentes. Você concorda?",
    ja: "まず、日と場所を決めることを提案します。例えば、土曜日の15時に駅の前で会うのはどうでしょうか？ その後、誰が何を持ってくるか、誰をまだ招待するか話し合いましょう。飲み物と食べ物を用意できます。私の意見では、みんなが満足するように一緒に決めるべきです。賛成ですか？",
    ar: "أولاً، أقترح تحديد يوم ومكان محددين. على سبيل المثال، podemos نلتقي السبت الساعة الثالثة مساءً أمام المحطة. ماذا رأي؟ بعد ذلك، يمكنني الاهتمام بالمشروبات والطعام. يمكننا أيضًا دعوة بعض الأصدقاء. في رأيي، يجب أن نقرر معًا حتى يكون الجميع راضين. هل أنت موافق؟",
  };
  return bodies[code] ?? "First, let's fix a day and meeting place. Then we can discuss what to bring and who to invite. I'll happily organize drinks and food. In my opinion, we should decide everything together so everyone is happy. Do you agree?";
}

function part2TopicWord(code: string): string {
  const words: Record<string, string> = {
    de: "dieses Thema",
    fr: "ce sujet",
    es: "este tema",
    it: "questo argomento",
    pt: "este tema",
    ja: "このテーマ",
    ar: "هذا الموضوع",
  };
  return words[code] ?? "this topic";
}

function part2Intro(code: string, safeTopic: string): string {
  const intros: Record<string, string> = {
    de: `Ich möchte euch heute etwas über „${safeTopic}“ erzählen. Zuerst möchte ich von meinen eigenen Erfahrungen berichten: Das Thema begleitet mich in meinem Alltag und ich höre viele verschiedene Meinungen dazu.`,
    fr: `Je voudrais vous parler aujourd'hui du thème « ${safeTopic} ». Tout d'abord, je peux partager mon expérience personnelle : ce sujet fait partie de mon quotidien et j'en entends souvent parler autour de moi.`,
    es: `Me gustaría hablarles hoy sobre «${safeTopic}». En primer lugar, quiero compartir mi experiencia personal: este tema forma parte de mi día a día y oigo opiniones muy diferentes al respecto.`,
    it: `Vorrei parlarvi oggi di «${safeTopic}». Per prima cosa, posso condividere la mia esperienza personale: questo argomento fa parte della mia vita quotidiana e sento spesso parlarne attorno a me.`,
    pt: `Gostaria de falar com vocês hoje sobre «${safeTopic}». Primeiro, posso compartilhar minha experiência pessoal: este tema faz parte do meu dia a dia e ouço opiniões muito diferentes a respeito.`,
    ja: `今日は「${safeTopic}」についてお話ししたいと思います。まず、私自身の経験をお話しします：このテーマは私の日常生活の一部であり、周りでもよく耳にする話題です。`,
    ar: `أريد أن أتحدث معكم اليوم عن «${safeTopic}». أولاً، يمكنني مشاركة تجربتي الشخصية: هذا الموضوع جزء من حياتي اليومية وأسمع آراء مختلفة حوله باستمرار.`,
  };
  return intros[code] ?? `I'd like to talk to you today about "${safeTopic}". First, let me share my personal experience: this topic is part of my daily life and I hear many different opinions about it.`;
}

function part2Body(code: string): string {
  const bodies: Record<string, string> = {
    de: "Danach nenne ich die Vorteile: Man lernt neue Möglichkeiten kennen und kann Erfahrungen mit anderen teilen. Allerdings darf man auch die Nachteile nicht vergessen, denn nicht alles ist positiv. Meiner Meinung nach kommt es darauf an, wie wir mit dem Thema umgehen. Abschließend möchte ich sagen, dass wir offen darüber sprechen sollten. Vielen Dank für Ihre Aufmerksamkeit.",
    fr: "Ensuite, je voudrais présenter les avantages : on découvre de nouvelles possibilités et on peut échanger avec les autres. Cependant, il ne faut pas oublier les inconvénients, car tout n'est pas toujours positif. À mon avis, tout dépend de la façon dont on aborde ce sujet. Pour conclure, je pense qu'il faut en parler ouvertement. Merci de votre attention.",
    es: "Después, les presentaré las ventajas: descubrimos nuevas posibilidades y podemos intercambiar ideas con los demás. Sin embargo, no debemos olvidar los inconvenientes, porque no todo es siempre positivo. En mi opinión, todo depende de cómo tratemos este tema. Para terminar, creo que debemos hablar de ello con sinceridad. Muchas gracias por su atención.",
    it: "Dopo, vi presenterò i vantaggi: scopriamo nuove possibilità e possiamo scambiare idee con gli altri. Tuttavia, non dobbiamo dimenticare gli svantaggi, perché non tutto è sempre positivo. Secondo me, tutto dipende da come affrontiamo questo argomento. Per concludere, penso che dobbiamo parlarne apertamente. Grazie per la vostra attenzione.",
    pt: "Depois, apresentarei as vantagens: descobrimos novas possibilidades e podemos trocar ideias com os outros. No entanto, não devemos esquecer as desvantagens, porque nem tudo é sempre positivo. Na minha opinião, tudo depende de como tratamos este tema. Para concluir, acho que devemos falar sobre isso com sinceridade. Muito obrigado pela atenção de vocês.",
    ja: "次に、メリットについてお話しします：新しい可能性を発見し、他の人とアイデアを交換することができます。しかし、デメリットも忘れてはいけません。すべてが常にポジティブとは限りません。私の意見では、このテーマにどう向き合うかが重要です。最後に、このテーマについてオープンに話し合うべきだと考えます。ご清聴ありがとうございました。",
    ar: "ثم، سأعرض المزايا: نكتشف إمكانيات جديدة ويمكننا تبادل الأفكار مع الآخرين. ومع ذلك، لا يجب أن ننسى العيوب، لأن الأمور ليست دائمًا إيجابية. في رأيي، كل شيء يعتمد على كيفية تعاملنا مع هذا الموضوع. في الختام، أعتقد أنه يجب علينا التحدث عن هذا بصراحة. شكرًا لكم على الاهتمام.",
  };
  return bodies[code] ?? "Next, let me present the advantages: we discover new possibilities and can exchange ideas with others. However, we must not forget the disadvantages, because not everything is always positive. In my opinion, it all depends on how we approach this topic. In conclusion, I think we should talk about it openly. Thank you for your attention.";
}

function part2Outro(code: string): string {
  const outros: Record<string, string> = {
    de: "",
    fr: "",
    es: "",
    it: "",
    pt: "",
    ja: "",
    ar: "",
  };
  return outros[code] ?? "";
}

/** Offline sample answer used when the AI sample-answer endpoint is unavailable. */
export function buildSpeakingModelAnswer({ part, speaking, languageCode }: SpeakingModelAnswerInput): string {
  const code = normCode(languageCode);
  const title = (part === 1 ? speaking.part1?.title : speaking.part2?.title) || "";
  const scenario = (part === 1 ? speaking.part1?.scenario : "") || "";
  const topic = speaking.part2?.topic || title || scenario;

  if (part === 1) {
    return `${part1Intro(code)} ${part1Body(code)}`;
  }

  const safeTopic = topic.trim() || title.trim() || part2TopicWord(code);
  return `${part2Intro(code, safeTopic)} ${part2Body(code)} ${part2Outro(code)}`.trim();
}
