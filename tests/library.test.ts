import { describe, expect, it } from "vitest";
import { normalizeSearch, rankTopics, scoreTopic, libraryStats, searchLibrary, getTopic, listSources } from "@/lib/library";
import type { Topic } from "@/lib/types";

function topic(overrides: Partial<Topic> & { id: string }): Topic {
  return {
    title: "Topic",
    sourceId: "s01",
    preview: "preview",
    text: "text",
    pageStart: 1,
    pageEnd: 1,
    ...overrides,
  };
}

describe("search normalization and scoring", () => {
  it("folds case, umlauts and punctuation", () => {
    expect(normalizeSearch("  ÜBUNG: Straße, Grüße!  ")).toBe("ubung strasse grusse");
    expect(normalizeSearch("Perfekt – mein Wochenende")).toBe("perfekt mein wochenende");
  });

  it("ranks title hits above body hits", () => {
    const inTitle = topic({ id: "title", title: "Lückentext: Mein Wochenende", text: "Perfekt üben." });
    const inBody = topic({ id: "body", title: "Lückentext: Beim Arzt", text: "Am Wochenende war ich krank." });
    expect(scoreTopic(inTitle, "wochenende")).toBeGreaterThan(scoreTopic(inBody, "wochenende"));
    expect(rankTopics([inBody, inTitle], "wochenende").map((item) => item.id)).toEqual(["title", "body"]);
  });

  it("requires every query word to appear", () => {
    const a = topic({ id: "a", title: "Beim Arzt", text: "Ich habe Kopfschmerzen." });
    const b = topic({ id: "b", title: "Wochenende", text: "Wir gehen ins Kino." });
    expect(rankTopics([a, b], "arzt kopfschmerzen").map((item) => item.id)).toEqual(["a"]);
    expect(rankTopics([a, b], "arzt kino")).toEqual([]);
  });

  it("returns nothing for an empty query and respects the limit", () => {
    const topics = Array.from({ length: 5 }, (_, index) =>
      topic({ id: `t${index}`, title: `Perfekt ${index}`, text: "Perfekt üben" }),
    );
    expect(rankTopics(topics, "   ")).toEqual([]);
    expect(rankTopics(topics, "perfekt", 3)).toHaveLength(3);
  });
});

describe("built library data", () => {
  it("has the readable exercise sheets and grammar, and flags Lagune as needing OCR", () => {
    const stats = libraryStats();
    expect(stats.readySources).toBeGreaterThanOrEqual(11);
    expect(stats.topics).toBeGreaterThan(20);
    expect(stats.needsOcr).toBeGreaterThanOrEqual(9);

    const sources = listSources();
    const lagune = sources.filter((source) => source.title.toLowerCase().includes("lagune"));
    expect(lagune.length).toBeGreaterThanOrEqual(9);
    expect(lagune.every((source) => source.status !== "ready" || source.topicCount === 0)).toBe(true);
  });

  it("finds Wochenende and grammar topics through the real data", () => {
    const weekend = searchLibrary("wochenende");
    expect(weekend.length).toBeGreaterThan(0);
    expect(weekend[0].preview.length).toBeGreaterThan(10);

    const grammar = searchLibrary("konjunktiv");
    expect(grammar.length).toBeGreaterThan(0);

    const first = getTopic(weekend[0].id);
    expect(first?.text.length).toBeGreaterThan(50);
    expect(getTopic("does-not-exist")).toBeNull();
  });
});
