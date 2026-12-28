/** Targeted semantic guard; not a general grammar checker. Distractors may be incorrect. */
export function hasInvalidGermanDuAnswer(q: { question: string; options: string[]; answerIndex: number }): boolean {
  if (!/\bdu\s+_{2,}/i.test(q.question)) return false;
  const answer = q.options[q.answerIndex]?.trim().toLowerCase();
  return /^(?:muss|kann|darf|soll|will|mag|müssen|können|dürfen|sollen|wollen|mögen)$/.test(answer ?? "");
}
