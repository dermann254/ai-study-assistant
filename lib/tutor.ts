import { ProviderError, createChatCompletion, type ChatCompletionFn } from "@/lib/ai";
import { buildTutorMessages, type ChatMessage } from "@/lib/prompt";
import type { TurnContext } from "@/lib/types";
import { TutorOutputError, parseTutorOutput } from "@/lib/validation";

export interface RunTutorOptions {
  complete?: ChatCompletionFn;
  sleep?: (ms: number) => Promise<void>;
}

const defaultSleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

const STOPWORDS = new Set([
  // German function words
  "der", "die", "das", "den", "dem", "des", "ein", "eine", "einen", "einem", "einer", "eines",
  "und", "oder", "aber", "ich", "du", "er", "sie", "es", "wir", "ihr", "bin", "bist", "ist", "sind",
  "seid", "habe", "hast", "hat", "haben", "habt", "hatte", "hatten", "war", "waren", "wird",
  "werden", "wurde", "wurden", "nicht", "kein", "keine", "mit", "nach", "aus", "bei", "von", "zu",
  "zum", "zur", "in", "im", "ins", "am", "an", "auf", "fur", "uber", "unter", "vor", "hinter",
  "neben", "zwischen", "heute", "gestern", "morgen", "jetzt", "dann", "weil", "dass", "wenn", "ob",
  "als", "auch", "noch", "schon", "sehr", "gern", "gerne", "bitte", "mal", "so", "wie", "was",
  "wer", "wo", "wann", "warum", "sich", "man", "dieser", "diese", "dieses", "hier", "dort",
  // English function words
  "the", "a", "an", "to", "of", "in", "on", "at", "for", "and", "or", "but", "i", "you", "he",
  "she", "it", "we", "they", "is", "are", "was", "were", "am", "be", "been", "have", "has", "had",
  "do", "does", "did", "my", "your", "his", "her", "our", "their", "this", "that", "these",
  "those", "with", "from", "by", "about", "what", "who", "where", "when", "why", "how",
  // Spanish function words
  "el", "la", "los", "las", "un", "una", "unos", "unas", "de", "del", "que", "y", "en", "por",
  "para", "con", "mi", "mis", "tu", "tus", "su", "sus", "es", "son", "era", "eran", "soy", "eres",
  "soy", "hemos", "han", "ha", "he", "lo", "le", "les", "al", "se", "no", "muy", "pero", "como",
]);

function normalizeTokens(value: string): string[] {
  return value
    .replace(/ß/g, "ss")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean);
}

/**
 * True when a review cue gives the target away before the learner tries:
 * it contains the whole target, a three-word phrase from it, or (for short
 * targets) the content words that make the target unique.
 */
export function cueRevealsTarget(cue: string, target: string): boolean {
  const cueTokens = normalizeTokens(cue);
  const targetTokens = normalizeTokens(target);
  if (cueTokens.length === 0 || targetTokens.length === 0) return false;

  const cueString = ` ${cueTokens.join(" ")} `;
  if (cueString.includes(` ${targetTokens.join(" ")} `)) return true;

  if (targetTokens.length >= 3) {
    for (let index = 0; index <= targetTokens.length - 3; index += 1) {
      const shingle = targetTokens.slice(index, index + 3).join(" ");
      if (cueString.includes(` ${shingle} `)) return true;
    }
  }

  const content = [...new Set(targetTokens.filter((token) => !STOPWORDS.has(token)))];
  if (content.length === 0) return false;
  const cueSet = new Set(cueTokens);
  const overlap = content.filter((token) => cueSet.has(token)).length;
  if (content.length === 1) return overlap === 1;
  return overlap >= 2;
}

const META_LABEL_LINE =
  /^\s*(?:Korrigierter Satz|Korrektur|Corrected sentence|Corrected version|Corrected text|Correction|Translation|Note|Hinweis)\s*:/i;
const ENGLISH_FIX_ASIDE = /\b(?:I'll fix|I will fix|Let me fix)\b/i;

/** True when `reply` has a label line or an English aside that should not be spoken. */
export function replyHasMetaLeak(reply: string, languageIsEnglish: boolean): boolean {
  if (reply.split(/\r?\n/).some((line) => META_LABEL_LINE.test(line))) return true;
  if (!languageIsEnglish && ENGLISH_FIX_ASIDE.test(reply)) return true;
  return false;
}

/** Remove label lines such as "Korrigierter Satz: ..." from a reply. */
export function stripMetaLabelLines(reply: string): string {
  return reply
    .split(/\r?\n/)
    .filter((line) => !META_LABEL_LINE.test(line))
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/**
 * Ask the tutor brain for one structured turn. Retries once: after a
 * retryable provider error, after a reply that is not valid JSON, after a
 * reply with meta notes, or after a review cue that gives away the target.
 */
export async function runTutorTurn(
  context: TurnContext,
  text: string | undefined,
  options: RunTutorOptions = {},
): Promise<ReturnType<typeof parseTutorOutput>> {
  const complete = options.complete ?? createChatCompletion;
  const sleep = options.sleep ?? defaultSleep;
  const reviewSchema = context.mode === "review" && Boolean(context.reviewTarget) && !context.opening;
  const languageIsEnglish = context.language.code === "en";
  const messages: ChatMessage[] = buildTutorMessages(context, text);

  let lastError: unknown;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const result = await complete(messages, {
        review: reviewSchema,
        reasoningEffort: attempt === 0 ? "none" : "low",
      });
      const turn = parseTutorOutput(result.content);
      if (replyHasMetaLeak(turn.reply, languageIsEnglish)) {
        if (attempt === 1) {
          return { ...turn, reply: stripMetaLabelLines(turn.reply) || turn.reply };
        }
        throw new TutorOutputError("The reply included a label line or a meta note.");
      }
      if (
        context.opening &&
        context.mode === "review" &&
        context.reviewTarget &&
        (cueRevealsTarget(turn.reply, context.reviewTarget) ||
          cueRevealsTarget(turn.replyEnglish, context.reviewTarget))
      ) {
        throw new TutorOutputError("The review cue gave away the target sentence.");
      }
      return turn;
    } catch (error) {
      lastError = error;
      const canRetry =
        attempt === 0 && (error instanceof TutorOutputError || (error instanceof ProviderError && error.retryable));
      if (!canRetry) break;

      if (error instanceof TutorOutputError) {
        const leakedCue = /gave away the target/i.test(error.message);
        const leakedMeta = /meta note/i.test(error.message);
        messages.push({
          role: "system",
          content: leakedCue
            ? "Your previous cue gave away the target sentence. Give a new cue for the same fix. Do not use the target sentence, any phrase from it, its nouns, verbs, adjectives, or places, and do not give an example answer or write 'you can say'. Put the situation and question in replyEnglish; keep reply a generic short lead-in in the target language."
            : leakedMeta
              ? "Your previous reply included a label line or a note about fixing something. `reply` must contain only the words spoken to the learner, with no labels, notes, or English asides. Return the same helpful answer as one clean JSON object."
              : "Your previous answer was rejected because it was not valid JSON matching the schema. Return only one JSON object that matches the schema.",
        });
      } else {
        await sleep(350);
      }
    }
  }

  if (lastError instanceof ProviderError) throw lastError;
  if (lastError instanceof TutorOutputError) {
    throw new ProviderError("The tutor wrote an answer that could not be read.", { status: 502, retryable: true });
  }
  throw new ProviderError("The tutor could not answer.", { status: 502, retryable: true });
}
