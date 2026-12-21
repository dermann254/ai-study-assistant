// Unified TTS helper used across all pages:
// - Calls POST /api/tts with languageCode + voiceGender
// - Plays the returned MP3 via data:audio/mp3 URL
// - Falls back to window.speechSynthesis when offline or on failure
// - Caches audio by "${languageCode}:${voiceGender}:${text}" key

"use client";



const AUDIO_CACHE = new Map<string, Blob>();
const CACHE_KEY_MAX = 50;

// IndexedDB cache for TTS audio (persists across page reloads)
const IDB_DB_NAME = "tts-audio-cache";
const IDB_STORE_NAME = "audio";
const IDB_VERSION = 1;

function openTtsDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("IndexedDB not available"));
      return;
    }
    const request = indexedDB.open(IDB_DB_NAME, IDB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(IDB_STORE_NAME)) {
        db.createObjectStore(IDB_STORE_NAME, { keyPath: "key" });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function idbGet(key: string): Promise<Blob | null> {
  try {
    const db = await openTtsDb();
    return new Promise((resolve) => {
      const tx = db.transaction(IDB_STORE_NAME, "readonly");
      const store = tx.objectStore(IDB_STORE_NAME);
      const req = store.get(key);
      req.onsuccess = () => {
        const result = req.result as { key: string; blob: Blob; timestamp: number } | undefined;
        resolve(result?.blob ?? null);
      };
      req.onerror = () => resolve(null);
    });
  } catch {
    return null;
  }
}

async function idbSet(key: string, blob: Blob): Promise<void> {
  try {
    const db = await openTtsDb();
    const tx = db.transaction(IDB_STORE_NAME, "readwrite");
    const store = tx.objectStore(IDB_STORE_NAME);
    store.put({ key, blob, timestamp: Date.now() });
  } catch {
    // ignore IndexedDB errors
  }
}

/** Cache management: evict oldest entry when over capacity */
function cacheEvict(key: string): void {
  if (AUDIO_CACHE.size >= CACHE_KEY_MAX) {
    const firstKey = AUDIO_CACHE.keys().next().value;
    if (firstKey && firstKey !== key) {
      AUDIO_CACHE.delete(firstKey);
    }
  }
}

/** Create a cache key from language, gender, and text hash */
function makeCacheKey(languageCode: string, voiceGender: string, text: string): string {
  const raw = `${languageCode}|${voiceGender}|${text}`;
  let hash = 0;
  for (let i = 0; i < raw.length; i++) {
    const char = raw.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash; // Convert to 32bit integer
  }
  return `${languageCode}:${voiceGender}:${Math.abs(hash).toString(36)}`;
}

/** Play audio from a URL, resolving when playback ends */
function playAudioFromUrl(url: string): Promise<void> {
  return new Promise((resolve) => {
    const audio = new Audio(url);
    let resolved = false;
    const cleanup = () => {
      if (url.startsWith("blob:")) {
        URL.revokeObjectURL(url);
      }
    };
    const done = () => {
      if (resolved) return;
      resolved = true;
      clearTimeout(timeout);
      cleanup();
      resolve();
    };
    const timeout = setTimeout(done, 10_000);
    audio.oncanplaythrough = () => {
      const playPromise = audio.play();
      if (playPromise && playPromise.catch) {
        playPromise.catch(() => {
          done();
        });
      }
    };
    audio.onended = done;
    audio.onerror = done;
  });
}

/** Play native speech with the selected language and voice gender.
 *  1. Calls /api/tts first for natural Neural MP3 audio.
 *  2. Falls back to browser speechSynthesis if offline or on failure.
 *  3. Caches results so repeated clicks are instant.
 */
export async function playNativeSpeech({
  text,
  languageCode,
  voiceGender,
}: {
  text: string;
  languageCode: string;
  voiceGender: "male" | "female";
}): Promise<void> {
  if (!text || !text.trim()) return;

  const cacheKey = makeCacheKey(languageCode, voiceGender, text);
  // Check in-memory cache first
  if (AUDIO_CACHE.has(cacheKey)) {
    const url = URL.createObjectURL(AUDIO_CACHE.get(cacheKey)!);
    return playAudioFromUrl(url);
  }
  // Check IndexedDB cache
  const idbBlob = await idbGet(cacheKey);
  if (idbBlob) {
    const url = URL.createObjectURL(idbBlob);
    AUDIO_CACHE.set(cacheKey, idbBlob);
    return playAudioFromUrl(url);
  }

  // Step 1: Try /api/tts for Neural MP3 audio
  try {
    const response = await fetch("/api/tts", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        text: text.trim().slice(0, 600),
        language: languageCode,
        gender: voiceGender,
      }),
      // Do not let a slow speech service block the UI
      signal: AbortSignal.timeout(20_000),
    });

    if (response.ok) {
      const data = (await response.json()) as {
        fallback?: boolean;
        audio?: string; // base64 MP3
        locale?: string;
        tts?: string;
      } | null;

      if (data && !data.fallback && typeof data.audio === "string" && data.audio) {
        // Decode base64 MP3 and create data: URL
        const binary = atob(data.audio);
        const bytes = new Uint8Array(binary.length);
        for (let i = 0; i < binary.length; i++) {
          bytes[i] = binary.charCodeAt(i);
        }
        const blob = new Blob([bytes], { type: "audio/mpeg" });
        const url = URL.createObjectURL(blob);
        AUDIO_CACHE.set(cacheKey, blob);
        cacheEvict(cacheKey);
        // Store in IndexedDB for persistence
        idbSet(cacheKey, blob);
        return playAudioFromUrl(url);
      }
    }
  } catch (err) {
    console.error("[tts] /api/tts request failed:", err);
  }

  // Step 2: Fall back to browser speechSynthesis
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;

  const synth = window.speechSynthesis;
  if (!synth) return;

  // Pick a voice matching the language prefix
  const localeMap: Record<string, string> = {
    "de": "de-DE",
    "fr": "fr-FR",
    "es": "es-ES",
    "it": "it-IT",
    "pt": "pt-BR",
    "ja": "ja-JP",
    "ar": "ar-SA",
  };
  const locale = localeMap[languageCode] || "en-US";

  // Cancel any ongoing synthesis
  synth.cancel();

  // Find a voice for this language
  const availableVoices = synth.getVoices();
  const matchingVoices = availableVoices.filter(
    (voice) => voice.lang && voice.lang.startsWith(languageCode)
  );

  if (matchingVoices.length > 0) {
    // Prefer natural/neural voices
    const sorted = [...matchingVoices].sort(
      (a, b) =>
        (/(natural|neural)/i.test(b.name || "") ? 1 : 0) -
        (/(natural|neural)/i.test(a.name || "") ? 1 : 0) ||
        (a.name || "").localeCompare(b.name || "")
    );
    const voice = sorted[0];

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.voice = voice;
    utterance.lang = locale;
    utterance.rate = 1;
    utterance.pitch = 1;

    return new Promise<void>((resolve) => {
      const finish = () => {
        synth.cancel();
        resolve();
      };
      utterance.onend = finish;
      utterance.onerror = finish;
      synth.speak(utterance);
    });
  }
}
