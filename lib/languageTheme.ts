export interface LanguageTheme {
  "--accent-primary": string;
  "--accent-foreground": string;
  "--accent-soft": string;
}

export const LANGUAGE_THEMES: Record<string, LanguageTheme> = {
  de: {
    "--accent-primary": "#FACC15",
    "--accent-foreground": "#09090B",
    "--accent-soft": "rgba(250, 204, 21, 0.16)",
  },
  fr: {
    "--accent-primary": "#3B82F6",
    "--accent-foreground": "#FFFFFF",
    "--accent-soft": "rgba(59, 130, 246, 0.18)",
  },
  es: {
    "--accent-primary": "#F59E0B",
    "--accent-foreground": "#09090B",
    "--accent-soft": "rgba(245, 158, 11, 0.16)",
  },
  it: {
    "--accent-primary": "#10B981",
    "--accent-foreground": "#09090B",
    "--accent-soft": "rgba(16, 185, 129, 0.16)",
  },
  pt: {
    "--accent-primary": "#22C55E",
    "--accent-foreground": "#09090B",
    "--accent-soft": "rgba(34, 197, 94, 0.16)",
  },
  ja: {
    "--accent-primary": "#F43F5E",
    "--accent-foreground": "#FFFFFF",
    "--accent-soft": "rgba(244, 63, 94, 0.18)",
  },
  ar: {
    "--accent-primary": "#059669",
    "--accent-foreground": "#FFFFFF",
    "--accent-soft": "rgba(5, 150, 105, 0.18)",
  },
};

export function applyLanguageTheme(languageCode: string): void {
  if (typeof document === "undefined") return;
  const theme = LANGUAGE_THEMES[languageCode] ?? LANGUAGE_THEMES.de;
  const root = document.documentElement;
  for (const [token, value] of Object.entries(theme)) {
    root.style.setProperty(token, value);
  }
  root.dataset.targetLanguage = languageCode;
}