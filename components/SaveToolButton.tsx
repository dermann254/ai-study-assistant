"use client";

import { useState } from "react";
import { Check, Save } from "lucide-react";

export function SaveToolButton({ storageKey, data }: { storageKey: string; data: unknown }) {
  const [saved, setSaved] = useState(false);

  function save() {
    try {
      localStorage.setItem(`sayitagain:tool:${storageKey}`, JSON.stringify({ ...((data as Record<string, unknown>) ?? {}), savedAt: new Date().toISOString() }));
      setSaved(true);
      window.setTimeout(() => setSaved(false), 2500);
    } catch {
      setSaved(false);
    }
  }

  return (
    <button type="button" onClick={save} className="btn btn-secondary min-h-[44px]">
      {saved ? <Check className="h-4 w-4" aria-hidden="true" /> : <Save className="h-4 w-4" aria-hidden="true" />}
      {saved ? "Saved on this device" : "Save to Profile"}
    </button>
  );
}
