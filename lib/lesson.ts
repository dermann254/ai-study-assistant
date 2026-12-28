/** Normalize both guided-stage and legacy flat lesson responses at the UI boundary. */
export interface LessonStage {
  id: string; title: string; content: string;
  phrases: { target: string; english: string; context: string; romaji?: string }[];
  grammar: string[];
  formal: { target: string; english: string; romaji?: string };
  casual: { target: string; english: string; romaji?: string };
  drills: { prompt: string; hint: string; sampleAnswer: string }[];
  scenario: string; expected: string; note: string;
}
export interface GuidedLesson { title: string; language: string; level: string; stages: LessonStage[] }
const record = (v: unknown): Record<string, unknown> => v !== null && typeof v === 'object' && !Array.isArray(v) ? v as Record<string, unknown> : {};
const text = (v: unknown): string => typeof v === 'string' ? v.trim() : '';
const list = (v: unknown): unknown[] => Array.isArray(v) ? v : [];
function phrase(v: unknown) { const p = record(v); return { target: text(p.target ?? p.german ?? p.text ?? v), english: text(p.english ?? p.translation), context: text(p.context ?? p.natural), romaji: text(p.romaji ?? p.pronunciation ?? p.furigana) }; }
function stage(v: unknown, index: number): LessonStage {
  const s = record(v), registers = record(s.registerComparison), speaking = record(s.speakingTask);
  const grammar = s.grammarPoints ?? s.grammar ?? s.gramma;
  return {
    id: text(s.id) || 'stage-' + (index + 1), title: text(s.title) || 'Stage ' + (index + 1), content: text(s.content ?? s.description),
    phrases: list(s.phrases).map(phrase).filter(p => p.target.length > 0),
    grammar: (Array.isArray(grammar) ? grammar : [grammar]).map(text).filter(Boolean),
    formal: phrase(registers.formal ?? s.formal), casual: phrase(registers.casual ?? s.casual),
    drills: list(s.exercises ?? s.drills).map(v => { const d = record(v); return { prompt: text(d.prompt ?? d.question ?? v), hint: text(d.hint), sampleAnswer: text(d.sampleAnswer ?? d.answer) }; }).filter(d => d.prompt.length > 0),
    scenario: text(speaking.scenario ?? s.scenario), expected: text(speaking.expected ?? s.expected), note: text(s.note),
  };
}
export function normalizeLesson(value: unknown, fallback: { language: string; level: string }): GuidedLesson {
  const raw = record(value);
  const stages = (Array.isArray(raw.stages) ? raw.stages : [raw]).map(stage).filter(s => s.content || s.phrases.length || s.grammar.length || s.drills.length || s.scenario || s.formal.target || s.casual.target);
  if (!stages.length) throw new Error('The lesson response was empty. Please generate it again.');
  return { title: text(raw.title) || 'Lesson', language: text(raw.language) || fallback.language, level: text(raw.level) || fallback.level, stages };
}
