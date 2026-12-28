import React from "react";
import { afterAll, afterEach, beforeEach, expect, it, vi } from "vitest";
const harness = vi.hoisted(() => ({ cursor: 0, slots: [] as any[], language: {} as any, effects: [] as (() => void)[], runEffects: false }));
vi.mock("react", async (original) => {
  const actual = await original<typeof import("react")>();
  function memo(factory: () => unknown, deps: unknown[]) {
    const i = harness.cursor++;
    const old = harness.slots[i];
    if (!old || deps.some((d, n) => !Object.is(d, old.deps[n]))) harness.slots[i] = { deps, value: factory() };
    return harness.slots[i].value;
  }
  return { ...actual,
    useRef: (value: unknown) => { const i = harness.cursor++; return harness.slots[i] ??= { current: value }; },
    useState: (initial: unknown) => { const i = harness.cursor++; if (!(i in harness.slots)) harness.slots[i] = initial; return [harness.slots[i], (v: any) => { harness.slots[i] = typeof v === "function" ? v(harness.slots[i]) : v; }]; },
    useEffect: (effect: () => (() => void) | void, deps: unknown[]) => {
      const i = harness.cursor++;
      const old = harness.slots[i];
      if (!old || deps.some((d, n) => !Object.is(d, old.deps[n]))) {
        old?.cleanup?.();
        const slot = { deps, cleanup: undefined as (() => void) | undefined };
        harness.slots[i] = slot;
        if (harness.runEffects) harness.effects.push(() => { slot.cleanup = effect() || undefined; });
      }
    }, useMemo: memo, useCallback: (fn: unknown, deps: unknown[]) => memo(() => fn, deps),
  };
});
vi.mock("@/lib/language-context", () => ({ LANGUAGE_CONTEXT_KEY: "test:language", useLanguageContext: () => harness.language }));
vi.mock("@/lib/storage", () => ({ CARDS_KEY: "test:cards" }));
import { AuthProvider } from "@/components/AuthProvider";
const user = { id: "sample", targetLanguage: "fr", cefrLevel: "B1", displayName: "Learner" };
let writes: Map<string, string>;
const fetchMock = vi.fn();
function render() {
  harness.cursor = 0;
  const value = AuthProvider({children: null}).props.value;
  for (const effect of harness.effects.splice(0)) effect();
  return value;
}
beforeEach(() => {
  harness.cursor = 0; harness.slots = []; harness.effects = []; harness.runEffects = false;
  harness.language = { languageCode: "fr", level: "B1", tease: "playful", setLanguageCode: vi.fn(), setLevel: vi.fn() };
  writes = new Map(); fetchMock.mockReset();
  vi.stubGlobal("React", React);
  vi.stubGlobal("fetch", fetchMock);
  vi.stubGlobal("localStorage", { setItem: (k: string,v: string) => writes.set(k,v), removeItem: (k: string) => writes.delete(k) });
});
afterAll(() => vi.unstubAllGlobals());
afterEach(() => { vi.useRealTimers(); });
it("keeps refresh callback stable when language context identity changes", () => {
  const first = render(); harness.language = {...harness.language, level: "B2"};
  expect(render().refreshUser).toBe(first.refreshUser);
});
it("does not discard a signed-in user on a transient session refresh error", async () => {
  fetchMock.mockResolvedValue({ok: true, json: async () => ({user, cards: []})});
  await render().refreshUser(); expect(render().user).toEqual(user);
  fetchMock.mockRejectedValue(new Error("offline")); await render().refreshUser();
  expect(render().user).toEqual(user);
});
it("does not treat an HTTP failure as a successful anonymous session", async () => {
  fetchMock.mockResolvedValue({ok: true, json: async () => ({user, cards: []})});
  await render().refreshUser();
  fetchMock.mockResolvedValue({ok: false, json: async () => ({error: "unavailable"})});
  await render().refreshUser(); expect(render().user).toEqual(user);
});
it("retains language and level when saving only a display name", async () => {
  fetchMock.mockResolvedValue({ok: true, json: async () => ({user: {...user, displayName: "Updated"}})});
  await render().updateProfile({displayName: "Updated"});
  expect(JSON.parse(writes.get("test:language")!)).toMatchObject({languageCode: "fr", level: "B1"});
});
it("does not clear local account state when logout fails", async () => {
  fetchMock.mockResolvedValue({ok: true, json: async () => ({user, cards: []})}); await render().refreshUser();
  fetchMock.mockResolvedValue({ok: false}); await expect(render().logout()).rejects.toThrow("Could not log out");
  expect(render().user).toEqual(user);
});

// Run the real synchronization effect, not just the provider's callbacks.
async function signedInSync() {
  vi.useFakeTimers();
  fetchMock.mockResolvedValue({ok: true, json: async () => ({user, cards: []})});
  await render().refreshUser();
  harness.runEffects = true;
  render();
  fetchMock.mockClear();
}
function choose(languageCode: string, level = "B1") {
  harness.language = {...harness.language, languageCode, level};
  render();
}
function profileWrites() {
  return fetchMock.mock.calls.filter(([url, init]) => url === "/api/auth/profile" && init?.method === "PATCH");
}
it("persists a change back to the original language and level after a confirmed save", async () => {
  await signedInSync();
  fetchMock.mockImplementation(async (_url, init) => ({ok: true, json: async () => ({user: {...user, ...JSON.parse(init.body)}})}));
  choose("de", "A2"); await vi.advanceTimersByTimeAsync(600); render();
  expect(render().user).toMatchObject({targetLanguage: "de", cefrLevel: "A2"});
  choose("fr", "B1"); await vi.advanceTimersByTimeAsync(600); render();
  expect(profileWrites().map(([, init]) => JSON.parse(init.body))).toEqual([
    {targetLanguage: "de", cefrLevel: "A2"}, {targetLanguage: "fr", cefrLevel: "B1"},
  ]);
  expect(render().user).toMatchObject({targetLanguage: "fr", cefrLevel: "B1"});
});
it("serializes a return to the original language behind an in-flight save", async () => {
  await signedInSync();
  let finish!: (value: unknown) => void;
  fetchMock.mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }))
    .mockImplementation(async (_url, init) => ({ok: true, json: async () => ({user: {...user, ...JSON.parse(init.body)}})}));
  choose("de"); await vi.advanceTimersByTimeAsync(600);
  choose("fr"); await vi.advanceTimersByTimeAsync(600);
  expect(profileWrites()).toHaveLength(1);
  finish({ok: true, json: async () => ({user: {...user, targetLanguage: "de"}})});
  await vi.advanceTimersByTimeAsync(0);
  expect(profileWrites().map(([, init]) => JSON.parse(init.body).targetLanguage)).toEqual(["de", "fr"]);
  expect(render().user.targetLanguage).toBe("fr");
});
it("does not advance the baseline on a failed save and can retry the same selection", async () => {
  await signedInSync();
  fetchMock.mockResolvedValueOnce({ok: false})
    .mockImplementation(async (_url, init) => ({ok: true, json: async () => ({user: {...user, ...JSON.parse(init.body)}})}));
  choose("de"); await vi.advanceTimersByTimeAsync(600);
  expect(render().user.targetLanguage).toBe("fr");
  choose("fr"); choose("de"); await vi.advanceTimersByTimeAsync(600);
  expect(profileWrites()).toHaveLength(2);
  expect(render().user.targetLanguage).toBe("de");
});

it("does not apply an old in-flight save after logout", async () => {
  await signedInSync();
  let finish!: (value: unknown) => void;
  fetchMock.mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }))
    .mockResolvedValue({ok: true});
  choose("de"); await vi.advanceTimersByTimeAsync(600);
  await render().logout();
  finish({ok: true, json: async () => ({user: {...user, targetLanguage: "de"}})});
  await vi.advanceTimersByTimeAsync(0);
  expect(render().user).toBeNull();
  expect(profileWrites()).toHaveLength(1);
});
