import type { MockExamPaper } from "@/types/mock-exam";

export interface SpeakingModelAnswerInput {
  part: 1 | 2;
  speaking: MockExamPaper["sections"]["speaking"];
  languageCode: string;
  level: string;
}

function normCode(code: string): "de" | "fr" | "es" {
  const lower = (code || "de").toLowerCase();
  if (lower.startsWith("fr")) return "fr";
  if (lower.startsWith("es")) return "es";
  return "de";
}

/** Offline sample answer used when the AI sample-answer endpoint is unavailable. */
export function buildSpeakingModelAnswer({ part, speaking, languageCode }: SpeakingModelAnswerInput): string {
  const code = normCode(languageCode);
  const title = (part === 1 ? speaking.part1?.title : speaking.part2?.title) || "";
  const scenario = (part === 1 ? speaking.part1?.scenario : "") || "";
  const topic = speaking.part2?.topic || title || scenario;

  if (part === 1) {
    if (code === "fr") {
      return "Bonjour ! Je veux bien préparer cette tâche avec vous. D'abord, je propose de fixer un jour et un lieu précis. Par exemple, nous pourrions nous retrouver samedi à quinze heures devant la gare. Qu'en pensez-vous ? Ensuite, je peux m'occuper des boissons et de la nourriture. Nous pourrions aussi inviter quelques amis. À mon avis, il faut décider ensemble pour que tout le monde soit content. Tu es d'accord ?";
    }
    if (code === "es") {
      return "¡Hola! Claro que sí, podemos preparar esta tarea juntos. Primero, propongo decidir el día y el lugar. Por ejemplo, podríamos quedar el sábado a las cinco delante de la estación. ¿Qué te parece? Después, yo puedo encargarme de las bebidas y de la comida. También podríamos invitar a algunos amigos. En mi opinión, debemos decidirlo entre todos para que todos estén contentos. ¿Estás de acuerdo?";
    }
    return "Guten Tag! Gerne plane ich das mit Ihnen. Zuerst schlage ich vor, dass wir einen Tag und einen Treffpunkt festlegen. Wir könnten uns zum Beispiel am Samstag um fünfzehn Uhr am Bahnhof treffen. Was halten Sie davon? Danach können wir besprechen, wer was mitbringt und wen wir noch einladen. Ich kann gerne Getränke und etwas zu essen organisieren. Meiner Meinung nach sollten wir alles gemeinsam entscheiden. Sind Sie damit einverstanden?";
  }

  const safeTopic = topic.trim() || title.trim() || (code === "fr" ? "ce sujet" : code === "es" ? "este tema" : "dieses Thema");
  if (code === "fr") {
    return `Je voudrais vous parler aujourd'hui du thème « ${safeTopic} ». Tout d'abord, je peux partager mon expérience personnelle : ce sujet fait partie de mon quotidien et j'en entends souvent parler autour de moi. Ensuite, je voudrais présenter les avantages : on découvre de nouvelles possibilités et on peut échanger avec les autres. Cependant, il ne faut pas oublier les inconvénients, car tout n'est pas toujours positif. À mon avis, tout dépend de la façon dont on aborde ce sujet. Pour conclure, je pense qu'il faut en parler ouvertement. Merci de votre attention.`;
  }
  if (code === "es") {
    return `Me gustaría hablarles hoy sobre «${safeTopic}». En primer lugar, quiero compartir mi experiencia personal: este tema forma parte de mi día a día y oigo opiniones muy diferentes al respecto. Después, les presentaré las ventajas: descubrimos nuevas posibilidades y podemos intercambiar ideas con los demás. Sin embargo, no debemos olvidar los inconvenientes, porque no todo es siempre positivo. En mi opinión, todo depende de cómo tratemos este tema. Para terminar, creo que debemos hablar de ello con sinceridad. Muchas gracias por su atención.`;
  }
  return `Ich möchte euch heute etwas über „${safeTopic}“ erzählen. Zuerst möchte ich von meinen eigenen Erfahrungen berichten: Das Thema begleitet mich in meinem Alltag und ich höre viele verschiedene Meinungen dazu. Danach nenne ich die Vorteile: Man lernt neue Möglichkeiten kennen und kann Erfahrungen mit anderen teilen. Allerdings darf man auch die Nachteile nicht vergessen, denn nicht alles ist positiv. Meiner Meinung nach kommt es darauf an, wie wir mit dem Thema umgehen. Abschließend möchte ich sagen, dass wir offen darüber sprechen sollten. Vielen Dank für Ihre Aufmerksamkeit.`;
}
