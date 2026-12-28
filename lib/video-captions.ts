export interface CaptionLine { start: number; duration: number; text: string; }
function time(value: string): number {
  const parts = value.split(":").map(Number);
  if ((parts.length !== 2 && parts.length !== 3) || parts.some(p => !Number.isFinite(p) || p < 0)) return NaN;
  return Math.round(parts.reduce((sum, part) => sum * 60 + part, 0) * 1000);
}
/** Official captions.download tfmt=vtt times are seconds; API output is always milliseconds.
 * Do not use youtube-transcript v1.3.1 offsets: its srv3 and classic parsers have different units. */
export function parseCaptionVtt(vtt: string): CaptionLine[] {
  const lines: CaptionLine[] = [];
  for (const block of vtt.replace(/\r/g, "").split(/\n\s*\n/)) {
    const rows = block.trim().split("\n");
    if (/^(NOTE|STYLE|REGION)(\s|$)/.test(rows[0] ?? "")) continue;
    const index = rows.findIndex(row => row.includes(" --> "));
    if (index < 0) continue;
    const match = rows[index].match(/^(\S+)\s+-->\s+(\S+)/);
    if (!match) continue;
    const start = time(match[1]); const end = time(match[2]);
    const text = rows.slice(index + 1).join(" ").replace(/<[^>]*>/g, "").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").trim();
    if (Number.isFinite(start) && Number.isFinite(end) && end > start && text) lines.push({ start, duration: end - start, text });
  }
  return lines.sort((a,b) => a.start - b.start);
}
