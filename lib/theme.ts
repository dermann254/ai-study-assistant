export interface ThemePalette {
  primary: string;
  primaryText: string;
  secondary: string;
  accentSoft: string;
  borderAccent: string;
}

function rgb(hex: string): number[] {
  const value = hex.replace("#", "");
  return [0, 2, 4].map(offset => parseInt(value.slice(offset, offset + 2), 16));
}
function luminance(hex: string): number {
  const [r, g, b] = rgb(hex).map(value => {
    const c = value / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
export function contrastRatio(a: string, b: string): number {
  const values = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (values[0] + 0.05) / (values[1] + 0.05);
}
export function readableForeground(background: string): string {
  return contrastRatio(background, "#FFFFFF") >= contrastRatio(background, "#111111") ? "#FFFFFF" : "#111111";
}
export function readableAccent(color: string, background = "#111827"): string {
  const channels = rgb(color);
  for (let step = 0; step <= 100; step += 1) {
    const tint = "#" + channels.map(c => Math.round(c + (255 - c) * step / 100).toString(16).padStart(2, "0")).join("");
    if (contrastRatio(tint, background) >= 4.5) return tint;
  }
  return "#FFFFFF";
}
export function languageThemeTokens(theme: ThemePalette): Record<string, string> {
  return {
    "--brand-primary": theme.primary,
    "--brand-primary-text": readableForeground(theme.primary),
    "--brand-secondary": theme.secondary,
    "--brand-secondary-text": readableForeground(theme.secondary),
    "--brand-accent-soft": theme.accentSoft,
    "--brand-soft-text": readableForeground(theme.accentSoft),
    "--brand-border": theme.borderAccent,
    "--accent-text": readableAccent(theme.primary),
  };
}
