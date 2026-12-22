import { NextResponse } from "next/server";
import { PDFDocument, rgb, StandardFonts } from "pdf-lib";
import { getNvidiaConfig } from "@/lib/ai";

export const runtime = "nodejs";
export const maxDuration = 120;

const INSTANT_COURSEBOOK_SCHEMA = {
  type: "object",
  properties: {
    title: { type: "string" },
    introduction: { type: "string" },
    chapters: {
      type: "array",
      items: {
        type: "object",
        properties: {
          title: { type: "string" },
          dialogue: { type: "string" },
          vocabulary: {
            type: "array",
            items: {
              type: "object",
              properties: {
                word: { type: "string" },
                translation: { type: "string" },
                example: { type: "string" },
              },
              required: ["word", "translation", "example"],
              additionalProperties: false,
            },
          },
          grammar: { type: "string" },
          exercises: {
            type: "array",
            items: {
              type: "object",
              properties: {
                instruction: { type: "string" },
                question: { type: "string" },
                answer: { type: "string" },
              },
              required: ["instruction", "question", "answer"],
              additionalProperties: false,
            },
          },
        },
        required: ["title", "dialogue", "vocabulary", "grammar", "exercises"],
        additionalProperties: false,
      },
    },
  },
  required: ["title", "introduction", "chapters"],
  additionalProperties: false,
};

function wrapText(font: any, size: number, text: string, maxWidth: number): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    const trial = current ? `${current} ${word}` : word;
    if (font.widthOfTextAtSize(trial, size) <= maxWidth) {
      current = trial;
    } else {
      if (current) lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines;
}

export async function POST(request: Request) {
  let body: { id?: string; title?: string; language?: string; cefrLevel?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }

  const { title, language, cefrLevel } = body;
  if (!title || !language || !cefrLevel) {
    return NextResponse.json({ error: "Missing title, language, or cefrLevel" }, { status: 400 });
  }

  const config = getNvidiaConfig();
  if (!config.apiKey) {
    return NextResponse.json(
      { error: "NVIDIA_API_KEY is not configured. Add it to .env.local to enable instant coursebook generation." },
      { status: 503 },
    );
  }

  // 1. Ask Nemotron for structured coursebook content
  const systemPrompt = `You are an expert language-course author. Generate a complete starter coursebook for ${language} at CEFR level ${cefrLevel}. Return ONLY valid JSON matching the schema. Include 4-6 chapters, each with: a title, a short dialogue (in ${language} with English translation), a vocabulary table (6-10 entries with word, translation, example sentence), a grammar rule explanation, and 2-3 exercises (instruction, question, answer). Keep content practical and beginner-friendly.`;
  const userPrompt = `Create the coursebook titled "${title}" for ${language} (${cefrLevel}).`;

  let nemotronContent: string;
  try {
    const res = await fetch(`${config.baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${config.apiKey}`,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({
        model: config.model,
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
        ],
        temperature: 0.7,
        top_p: 0.95,
        max_tokens: 4000,
        stream: false,
        response_format: {
          type: "json_schema",
          json_schema: {
            name: "instant_coursebook",
            strict: true,
            schema: INSTANT_COURSEBOOK_SCHEMA,
          },
        },
      }),
      signal: AbortSignal.timeout(90000),
      cache: "no-store",
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      return NextResponse.json(
        { error: `Nemotron generation failed (HTTP ${res.status}): ${errText}` },
        { status: 502 },
      );
    }

    const payload = await res.json();
    const first = payload?.choices?.[0];
    const message = first?.message as { content?: unknown } | undefined;
    let content = "";
    if (typeof message?.content === "string") {
      content = message.content;
    } else if (Array.isArray(message?.content)) {
      content = message.content
        .map((part) => (part && typeof part === "object" && typeof (part as { text?: unknown }).text === "string" ? (part as { text: string }).text : ""))
        .join("");
    }
    nemotronContent = content;
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Nemotron request failed";
    return NextResponse.json({ error: `Nemotron generation failed: ${msg}` }, { status: 502 });
  }

  let coursebook: unknown;
  try {
    coursebook = JSON.parse(nemotronContent);
  } catch {
    return NextResponse.json({ error: "Nemotron returned invalid JSON" }, { status: 502 });
  }

  // 2. Build the PDF with pdf-lib
  // StandardFonts.Helvetica only supports Latin-1 characters.
  // CJK text (Japanese, Chinese, Korean) will render as blank boxes.
  // No CJK TTF font is embedded in this project (fonts are large binaries, 5-20MB+).
  // A warning is added to the PDF title page for CJK languages.
  const CJK_LANGUAGES = new Set(["Japanese", "Chinese", "Korean"]);
  const isCjk = CJK_LANGUAGES.has(language);
  const pdfDoc = await PDFDocument.create();
  const helvetica = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const helveticaBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const pageSize = [612, 792]; // letter
  const marginX = 54;
  const maxWidth = pageSize[0] - 2 * marginX;

  let page = pdfDoc.addPage([pageSize[0], pageSize[1]]);
  let y = pageSize[1] - 60;

  function newPage() {
    page = pdfDoc.addPage([pageSize[0], pageSize[1]]);
    y = pageSize[1] - 60;
  }

  function ensureSpace(needed: number): void {
    if (y - needed < 60) newPage();
  }

  function drawText(text: string, font: any = helvetica, size: number = 11, color: any = rgb(0, 0, 0), lineHeight: number = 14): void {
    ensureSpace(lineHeight * 2);
    const lines = wrapText(font, size, text, maxWidth);
    for (const line of lines) {
      if (y - lineHeight < 40) newPage();
      page.drawText(line, { x: marginX, y, size, font, color });
      y -= lineHeight;
    }
  }

  function drawHeading(text: string, size: number = 16): void {
    ensureSpace(size * 2 + 20);
    page.drawText(text, { x: marginX, y, size, font: helveticaBold, color: rgb(0.1, 0.2, 0.4) });
    y -= size * 1.6 + 10;
  }

  function drawSubHeading(text: string, size: number = 12): void {
    ensureSpace(size * 1.6 + 8);
    page.drawText(text, { x: marginX, y, size, font: helveticaBold, color: rgb(0.2, 0.3, 0.5) });
    y -= size * 1.4 + 6;
  }

  function drawTable(rows: Array<{ word: string; translation: string; example: string }>): void {
    ensureSpace(20 + rows.length * 40);
    const colX = [marginX, marginX + 120, marginX + 260];
    const headerY = y - 14;
    page.drawRectangle({ x: marginX, y: headerY - 4, width: pageSize[0] - 2 * marginX, height: 16, color: rgb(0.1, 0.2, 0.4) });
    page.drawText("Word", { x: colX[0], y: headerY, size: 10, font: helveticaBold, color: rgb(1, 1, 1) });
    page.drawText("Translation", { x: colX[1], y: headerY, size: 10, font: helveticaBold, color: rgb(1, 1, 1) });
    page.drawText("Example", { x: colX[2], y: headerY, size: 10, font: helveticaBold, color: rgb(1, 1, 1) });
    y = headerY - 20;
    for (const row of rows) {
      if (y - 24 < 50) newPage();
      page.drawText(row.word, { x: colX[0], y, size: 10, font: helvetica, color: rgb(0, 0, 0) });
      page.drawText(row.translation, { x: colX[1], y, size: 10, font: helvetica, color: rgb(0, 0, 0) });
      page.drawText(row.example, { x: colX[2], y, size: 10, font: helvetica, color: rgb(0, 0, 0) });
      y -= 24;
    }
    y -= 10;
  }

  // Title page
  y = pageSize[1] - 120;
  drawSubHeading("INSTANT AI COURSEBOOK", 14);
  drawHeading(title || `${language} Starter Coursebook`, 26);
  drawText(`Language: ${language}`, helvetica, 13, rgb(0.2, 0.3, 0.5));
  drawText(`CEFR Level: ${cefrLevel}`, helvetica, 13, rgb(0.2, 0.3, 0.5));
  y -= 20;
  drawText("A generated starter coursebook with dialogues, vocabulary tables, grammar rules, and exercises.", helvetica, 11, rgb(0.3, 0.3, 0.3));
  drawText("Created by Nemotron AI + pdf-lib. Save to your library and read in the Course Reader.", helvetica, 11, rgb(0.3, 0.3, 0.3));
  if (isCjk) {
    y -= 16;
    drawText("⚠ Note: Japanese/Chinese/Korean characters may render as blank boxes.", helvetica, 10, rgb(0.7, 0.2, 0.2));
    drawText("Helvetica (built-in font) only supports Latin-1 characters. A CJK TTF font is not embedded.", helvetica, 10, rgb(0.7, 0.2, 0.2));
  }

  const cb = coursebook as {
    title: string;
    introduction: string;
    chapters: Array<{
      title: string;
      dialogue: string;
      vocabulary: Array<{ word: string; translation: string; example: string }>;
      grammar: string;
      exercises: Array<{ instruction: string; question: string; answer: string }>;
    }>;
  };

  // Introduction
  newPage();
  y = pageSize[1] - 80;
  drawHeading("Introduction", 20);
  drawText(cb.introduction || "Welcome to your instant starter coursebook. Work through each chapter, learn the vocabulary, study the grammar, and complete the exercises.");

  // Chapters
  for (const chapter of cb.chapters ?? []) {
    newPage();
    y = pageSize[1] - 80;
    drawHeading(`Chapter: ${chapter.title}`, 18);

    drawSubHeading("Dialogue");
    drawText(chapter.dialogue || "");

    drawSubHeading("Vocabulary");
    drawTable(chapter.vocabulary ?? []);

    drawSubHeading("Grammar");
    drawText(chapter.grammar || "");

    drawSubHeading("Exercises");
    for (const ex of chapter.exercises ?? []) {
      ensureSpace(40);
      page.drawText(`• ${ex.instruction}`, { x: marginX, y, size: 11, font: helveticaBold, color: rgb(0.1, 0.2, 0.4) });
      y -= 16;
      drawText(`Q: ${ex.question}`, { x: marginX + 20, y, size: 11, font: helvetica, color: rgb(0, 0, 0) });
      y -= 16;
      drawText(`A: ${ex.answer}`, { x: marginX + 20, y, size: 11, font: helvetica, color: rgb(0.2, 0.4, 0.2) });
      y -= 14;
    }
  }

  const pdfBytes = await pdfDoc.save();
  const buffer = Buffer.from(pdfBytes);

  return new NextResponse(buffer, {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Length": String(buffer.length),
      "Content-Disposition": `attachment; filename="${(title || "coursebook").replace(/[^a-zA-Z0-9._-]/g, "_")}.pdf"`,
      "Cache-Control": "no-store",
    },
  });
}
