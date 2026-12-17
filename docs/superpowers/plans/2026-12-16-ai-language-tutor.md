# Say It Again Implementation Plan

> **For the worker:** Execute this plan task by task in this session. Steps use checkbox (`- [ ]`) syntax for tracking. This folder is not a git repository, so the commit steps of the planning skill are skipped; verification is by tests and builds. A short progress ledger lives at `docs/superpowers/plans/2026-12-16-progress.md`.

**Goal:** Build "Say It Again", a voice-first language tutor web app that uses NVIDIA's Nemotron model for replies, NVIDIA Magpie for the tutor voice (with device voice fallback), the browser's speech recognition for voice input, and the learner's own PDF study material.

**Architecture:** Next.js 16.5 App Router app. Browser speech recognition turns voice into text; `POST /api/tutor/turn` calls NVIDIA's OpenAI-compatible Chat Completions endpoint with a strict JSON schema, validates the result, turns the reply into speech through NVIDIA's hosted Magpie TTS (or tells the browser to use its device voice), and returns JSON. Corrections and spaced-review cards live in browser localStorage. A Python script turns readable PDFs into `data/library.json`.

**Tech Stack:** Next.js 16.5.2, React 19.3, TypeScript 5.9, Tailwind CSS 4.3, zod 4, lucide-react, Vitest 5, Python 3 with `pdftotext`/`pypdf`.

**Spec:** `docs/superpowers/specs/2026-12-16-ai-language-tutor-design.md`

## Global Constraints

- NVIDIA only for server AI: `NVIDIA_API_KEY`; brain `nvidia/nemotron-3.5-super-vl-120b-a12b` at `https://integrate.api.nvidia.com/v1/chat/completions`; voice base `https://877104f7-e885-42b9-8de8-f6e4c6303969.invocation.api.nvcf.nvidia.com`. Overrides: `NVIDIA_BASE_URL`, `NVIDIA_MODEL`, `NVIDIA_TTS_BASE_URL`, `NVIDIA_TTS_VOICE`.
- API key stays server-side in `.env.local`; never exposed to the browser.
- At most 3 corrections per turn; reply hard cap 80 words; helper text in simple English; jokes target the mistake, never the person.
- Review intervals: 1, 3, 7, 16, 35, 60 days; new cards due in 1 day; miss resets to 1 day.
- Magpie locales: `de-DE, en-US, es-US, fr-FR, it-IT, pt-BR, zh-CN, vi-VN, hi-IN, ja-JP, ko-KR, ar-XA`. All other languages use browser speech synthesis.
- Browser voice input uses the Web Speech API; typing always works.
- Limits: text 1000 chars, history 12 messages, brief 6000 chars, review target 500 chars, speak text 600 chars, brain `max_tokens` 800.
- UI in English, warm "study desk" look (paper, ink, tomato, highlighter, moss), responsive at 375 px, reduced-motion respected.
- No accounts, no server database, no analytics, no demo/mock mode.

## Review Focus

1. Empty or garbled speech results, blocked microphone, and browsers without speech recognition: nothing is sent, the learner sees a clear message, typing still works.
2. Double opening turn under React StrictMode, double-click send, and clicks while the tutor is busy: exactly one turn runs at a time.
3. Browser autoplay blocking or Magpie failing: the reply text and cards still appear, and audio can be played by a user click or by the device voice.
4. Malformed, empty, fenced, or cut-off model JSON and NVIDIA 429/5xx: one retry, then a clear Retry action; no cards saved from failed turns.
5. Review answer leakage and regrading: the target fix is hidden during a cue, the first learner turn grades the card once, and later turns do not grade it again.

---

### Task 1: Scaffold and shell

**Files:** `package.json`, `next.config.ts`, `tsconfig.json`, `postcss.config.mjs`, `eslint.config.mjs`, `vitest.config.ts`, `.gitignore`, `.env.example`, `app/layout.tsx`, `app/globals.css`, `app/page.tsx` (placeholder), `app/not-found.tsx`, `components/SiteHeader.tsx`.

**Interfaces:**
- Produces: Tailwind theme tokens (`paper`, `ink`, `tomato`, `highlight`, `moss`, fonts `font-display` / `font-sans`), `SiteHeader` used by every page.

- [ ] Write package and config files; install dependencies with `npm install`.
- [ ] Add root layout with Fraunces + DM Sans fonts, metadata, and shared header.
- [ ] Run `npm run build`; expect exit 0.

### Task 2: Pure domain modules and tests

**Files:** `lib/types.ts`, `lib/languages.ts`, `lib/review.ts`, `lib/validation.ts`, `tests/review.test.ts`, `tests/languages.test.ts`, `tests/validation.test.ts`.

**Interfaces:**
- `LANGUAGES: Language[]` with `{code, name, nativeName, locale, magpieLocale}`; `getLanguage(code)`, `DEFAULT_SETTINGS`, `LEVELS`, `TEASE_LEVELS`.
- `addCard(cards, input, now)` / `gradeCard(card, correct, now)` / `dueCards(cards, now)` / `firstDueGroup(cards, now, limit=8)` / `oldestCards(cards, limit=5)`.
- `SettingsSchema`, `TurnContextSchema`, `TurnResponseSchema`, `TutorOutputSchema` (zod); `parseTutorOutput(raw: string)` returns validated `TutorTurn` with at most 3 corrections, or throws.

- [ ] Write failing tests: new card due next day; correct grades move through 1,3,7,16,35,60 and cap; miss resets; duplicate guard; due grouping by first language; language preset count 37 and German first/de-DE; JSON parse handles fenced JSON and rejects >3 corrections (sliced) or bad shapes; context rejects empty language name / huge brief.
- [ ] Run `npm test`; expect failing tests.
- [ ] Implement modules; rerun `npm test`; expect all pass.

### Task 3: Study material library

**Files:** `scripts/build_library.py`, `data/library.json`, `lib/library.ts`, `app/api/library/route.ts`, `tests/library.test.ts`.

**Interfaces:**
- JSON shape: `{generatedAt, sources: [{id, title, level, kind, status, pageCount, topicCount, topics: [{id, title, sourceId, preview, text, pageStart, pageEnd}]}]}`; non-ready sources have empty topics.
- `listSources()`, `searchLibrary(q)`, `getTopic(id)`, `libraryStats()`; `GET /api/library?q=&topic=`.

- [ ] Write `scripts/build_library.py`; run it; inspect summary (exercise sheets and grammar ready; Lagune `needs_ocr`; Treffpunkt filtered by page quality); JSON under 6 MB.
- [ ] Write failing tests for search normalization (umlauts, case, title weighting) using fixture topics; implement `lib/library.ts` and route; rerun tests.

### Task 4: NVIDIA brain, Magpie speech, API routes

**Files:** `lib/ai.ts`, `lib/prompt.ts`, `lib/tutor.ts`, `lib/speech.ts`, `app/api/tutor/turn/route.ts`, `app/api/speak/route.ts`, `tests/speech.test.ts`, `tests/tutor.test.ts`.

**Interfaces:**
- `createChatCompletion(messages, opts)` returns `{content, finishReason}`; throws `ProviderError` with status/retryable.
- `buildTutorMessages(context)` returns chat messages; `runTutorTurn(context, text?)` returns `TurnResponse` minus audio.
- `ttsPlan(language)` → `"magpie" | "browser"`; `magpieLocaleFor(language)`; `pickVoice(voices, locale, override)`; `synthesizeSpeech({text, locale})` → `{audioBase64, voice}` | throws; `makeSpeechResponse(text, language)` → `SpeakResponse`.
- Route `POST /api/tutor/turn`: 400 invalid input (zod issue codes, no secret), 503 `ai_not_configured`, 422 `empty_input` (empty text), 502 `tutor_failed` retryable after provider failure, 200 `TurnResponse`.
- Route `POST /api/speak`: 400 invalid, 503 missing key, 200 `{audio, tts, ttsVoice, ttsFallback}`.

- [ ] Write failing tests for `pickVoice` (override, base voice over style voice, empty), locale mapping, fenced/plain JSON parsing, context validation, and `makeSpeechResponse` browser fallback when no key.
- [ ] Implement modules and routes; rerun tests; expect pass.
- [ ] Typecheck with `npx tsc --noEmit`; expect exit 0.

### Task 5: Home, Library, Review pages

**Files:** `components/StartForm.tsx`, `components/LibraryClient.tsx`, `components/ReviewClient.tsx`, `components/CorrectionCard.tsx`, `lib/storage.ts`, `lib/speech-client.ts`, `app/page.tsx`, `app/library/page.tsx`, `app/review/page.tsx`, `app/globals.css`.

**Interfaces:**
- `loadSettings()`, `saveSettings()`, `loadCards()`, `saveCards()`, `loadBrief()`, `saveBrief()`, `loadReviewQueueIds()`, `saveReviewQueueIds()`; storage keys from spec 5.9.
- `speakInBrowser(text, locale, rate)`; `playWav(dataUrl, rate)`; `unlockAudio()`; `fetchSpeech(text, language)`; `speakPhrase(text, language, rate)` → `"magpie"|"browser"|"none"`.
- `CorrectionCard` props: `{said, fix, why, language, onSayAgain?, disabled?, saved?}`; buttons Hear it, Slow, Say it again.

- [ ] Implement storage and client speech helpers.
- [ ] Implement Home with setup form, start actions, due count, missing-key notice; Library with search, source cards, topics, not-ready list, Practice; Review with due groups, Practice due, Practice anyway, per-card actions, confirm delete.
- [ ] Add CorrectionCard and shared styles; run `npm run build`; expect exit 0.

### Task 6: Session room

**Files:** `components/SessionClient.tsx`, `app/session/page.tsx`, `lib/speech-client.ts` (recognizer), `app/globals.css`.

**Interfaces:**
- `createRecognizer(locale, handlers)` → `{start, stop, abort}`; handlers `{onInterim, onFinal, onNotice}`.
- Session reads settings, optional brief, optional review queue; runs opening, learner turns, "Say it again", review grading, and the review-complete state through `POST /api/tutor/turn`.
- `POST /api/tutor/turn` context mode: `"free" | "materials" | "review"`; materials sessions use German and the brief.

- [ ] Implement recognizer state machine and audio unlock / single-playback handling.
- [ ] Implement SessionClient: header, thread, tutor bubble (Replay, Show English), correction cards, pending/failed learner bubble, composer (hold/tap talk, text), state labels, End session summary, empty review state.
- [ ] Review mode: opening cue hides target; after feedback, grade once; show "Next fix" button for the next cue; after last card show "Review complete" and continue in free talk.
- [ ] Run `npm run build` and `npm test`; expect exit 0 / all pass.

### Task 7: Verification and handoff

- [ ] Run `npm test`, `npm run build`, `npm run lint`; fix any failures.
- [ ] Start `npm run dev` in the background on 127.0.0.1:3000; check logs; open preview.
- [ ] Smoke-test pages and interactions in a browser (Home, Library, Review, Session opening approval state). If the learner's NVIDIA key is in `.env.local`, run live German typed/voice turns, review flow, Spanish turn, and a non-Magpie language (Dutch) device-voice fallback; if no key, report live checks as not done and list the exact steps.
- [ ] Final self-review against the spec and Review Focus; record rulings and deferred items; report results plainly.
