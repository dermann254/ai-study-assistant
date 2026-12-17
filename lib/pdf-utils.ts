export function normalizePdfName(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]/g, "");
}

export function needsOcrFallback(totalPages: number, totalText: number, emptyPages: number): boolean {
  if (totalPages <= 0) return false;
  return totalText < 500 || emptyPages > Math.max(1, Math.floor(totalPages / 2));
}

export function findPdfFileInDir(dirEntries: string[], title: string): string | null {
  const target = normalizePdfName(title);
  const pdfs = dirEntries.filter((n) => n.toLowerCase().endsWith(".pdf"));
  // exact normalized match
  for (const name of pdfs) {
    if (normalizePdfName(name.replace(/\.pdf$/i, "")) === target) return name;
  }
  // contains match
  for (const name of pdfs) {
    const n = normalizePdfName(name.replace(/\.pdf$/i, ""));
    if (n.includes(target) || target.includes(n)) return name;
  }
  // word overlap
  const words = target.match(/[a-z0-9]{3,}/g) || [];
  for (const name of pdfs) {
    const n = normalizePdfName(name.replace(/\.pdf$/i, ""));
    if (words.length > 0 && words.every((w) => n.includes(w))) return name;
  }
  return null;
}
