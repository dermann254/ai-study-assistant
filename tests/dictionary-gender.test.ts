import { expect, it } from "vitest";
import { dictionaryGenderConsistent } from "@/lib/dictionary-validation";
it.each([
  ["de", "noun (neuter)", "der, die Häuser", false],
  ["German", "noun (neuter)", "das Haus · die Häuser", true],
  ["de", "noun (feminine)", "der Tisch", false],
  ["de", "noun (masculine)", "der Tisch", true],
  ["fr", "noun (neuter)", "der", true],
])("checks article/gender agreement for %s %s %s", (lang, partOfSpeech, grammarBadge, expected) => {
  expect(dictionaryGenderConsistent(lang as string, {partOfSpeech: partOfSpeech as string, grammarBadge: grammarBadge as string})).toBe(expected);
});
