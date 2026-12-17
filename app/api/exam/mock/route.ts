import { NextResponse } from "next/server";
import { isAiConfigured } from "@/lib/ai";
import { nvidiaJsonCompletion } from "@/lib/nvidia";
import { apiError, originAllowed, readJson } from "@/lib/http";

export const runtime = "nodejs";
export const maxDuration = 120;

interface MockSection {
  name: string;
  timeMinutes: number;
  tasks: { prompt: string; promptEn: string; type: string; answer?: string }[];
}

interface MockExam {
  board: string;
  level: string;
  title: string;
  sections: MockSection[];
  totalMinutes: number;
}

const STATIC_EXAMS: Record<string, MockExam> = {
  goetheB1: {
    board: "goethe",
    level: "B1",
    title: "Goethe-Zertifikat B1 Mock Exam",
    sections: [
      {
        name: "Lesen",
        timeMinutes: 65,
        tasks: [
          { prompt: "Lesen Sie den Text und beantworten Sie die Fragen.", promptEn: "Read the text and answer the questions.", type: "reading", answer: "Siehe unten" },
          { prompt: "Welche Informationen sind wichtig?", promptEn: "Which information is important?", type: "multiple_choice", answer: "Die relevanten Details" },
          { prompt: "Wahr oder falsch: Der Text erwaehnt ein Konzert.", promptEn: "True or false: The text mentions a concert.", type: "gap_fill", answer: "falsch" },
          { prompt: "Vervollstaendigen Sie das Dialogfeld.", promptEn: "Complete the dialogue.", type: "gap_fill", answer: "Siehe Musterantwort" },
          { prompt: "Schreiben Sie einen kurzen Kommentar (40-60 Woerter).", promptEn: "Write a short comment (40-60 words).", type: "writing", answer: "Musterantwort nach der Pruefung." },
        ],
      },
      {
        name: "Hoeren",
        timeMinutes: 40,
        tasks: [
          { prompt: "Hoeren Sie zu und waehlen Sie die richtige Antwort.", promptEn: "Listen and choose the correct answer.", type: "multiple_choice", answer: "Richtige Antwort" },
          { prompt: "Was sagt der Sprecher ueber das Bild?", promptEn: "What does the speaker say about the picture?", type: "gap_fill", answer: "Sie sieht gluecklich." },
          { prompt: "Welches Thema wird besprochen?", promptEn: "What topic is discussed?", type: "multiple_choice", answer: "Reiseplanung" },
          { prompt: "Vervollstaendigen Sie die Notizen.", promptEn: "Complete the notes.", type: "gap_fill", answer: "Name, Uhrzeit, Ort" },
          { prompt: "Beantworten Sie die Frage zum Audio.", promptEn: "Answer the question about the audio.", type: "multiple_choice", answer: "Ja, ich habe das verstanden." },
        ],
      },
      {
        name: "Schreiben",
        timeMinutes: 60,
        tasks: [
          { prompt: "Schreiben Sie einen Forum-Reply (80-100 Woerter) zum Thema: Nachhaltigkeit im Alltag.", promptEn: "Write a forum reply (80-100 words) on the topic: Sustainability in daily life.", type: "writing", answer: "Musterantwort nach der Pruefung." },
          { prompt: "Welche Argumente werden genannt?", promptEn: "Which arguments are mentioned?", type: "multiple_choice", answer: "Umweltschutz, Kostenersparnis" },
        ],
      },
      {
        name: "Sprechen",
        timeMinutes: 15,
        tasks: [
          { prompt: "Gemeinsam etwas planen: Sie und Ihr Partner planen ein Wochenende in Berlin.", promptEn: "Plan together: You and your partner plan a weekend in Berlin.", type: "speaking", answer: "Musterdialog nach der Pruefung." },
          { prompt: "Stellen Sie sich vor, Sie sind am Bahnhof. Fragen Sie nach dem Gleis.", promptEn: "Imagine you are at the train station. Ask for the platform.", type: "speaking", answer: "Gleis 3, bitte." },
        ],
      },
    ],
    totalMinutes: 180,
  },
  osdB1: {
    board: "osd",
    level: "B1",
    title: "OSD ZB1 Mock Exam",
    sections: [
      {
        name: "Written",
        timeMinutes: 105,
        tasks: [
          { prompt: "Lesen Sie den Text und beantworten Sie die Fragen.", promptEn: "Read the text and answer the questions.", type: "reading", answer: "Siehe unten" },
          { prompt: "Vervollstaendigen Sie den Lueckentext.", promptEn: "Complete the gap fill text.", type: "gap_fill", answer: "Loesung" },
          { prompt: "Schreiben Sie eine E-Mail (60-80 Woerter).", promptEn: "Write an email (60-80 words).", type: "writing", answer: "Musterantwort" },
        ],
      },
      {
        name: "Oral",
        timeMinutes: 30,
        tasks: [
          { prompt: "Stellen Sie sich vor, Sie sind in Wien. Fragen Sie nach dem Weg zum Stadtpark.", promptEn: "Imagine you are in Vienna. Ask for the way to the city park.", type: "speaking", answer: "Stadtpark, bitte." },
          { prompt: "Beschreiben Sie ein Foto.", promptEn: "Describe a photo.", type: "speaking", answer: "Beschreibung des Bildes." },
        ],
      },
    ],
    totalMinutes: 135,
  },
  telcB1: {
    board: "telc",
    level: "B1",
    title: "TELC B1 Mock Exam",
    sections: [
      {
        name: "Lesen",
        timeMinutes: 90,
        tasks: [
          { prompt: "Lesen Sie den Text und beantworten Sie die Fragen.", promptEn: "Read the text and answer the questions.", type: "reading", answer: "Siehe unten" },
          { prompt: "Vervollstaendigen Sie den Lueckentext (Sprachbausteine).", promptEn: "Complete the gap fill (language elements).", type: "gap_fill", answer: "Loesung" },
          { prompt: "Welches Argument ist stark?", promptEn: "Which argument is strong?", type: "multiple_choice", answer: "Das Argument mit den Fakten" },
        ],
      },
      {
        name: "Hoeren",
        timeMinutes: 30,
        tasks: [
          { prompt: "Hoeren Sie zu und waehlen Sie die richtige Antwort.", promptEn: "Listen and choose the correct answer.", type: "multiple_choice", answer: "Richtige Antwort" },
          { prompt: "Was sagt die Frau ueber das Bild?", promptEn: "What does the woman say about the picture?", type: "gap_fill", answer: "Sie sieht muede." },
        ],
      },
      {
        name: "Sprachbausteine",
        timeMinutes: 20,
        tasks: [
          { prompt: "Vervollstaendigen Sie den Satz: Ich ______ gerne Musik hoeren.", promptEn: "Complete the sentence: I ______ like to listen to music.", type: "gap_fill", answer: "mag" },
          { prompt: "Welches Wort passt nicht?", promptEn: "Which word does not fit?", type: "multiple_choice", answer: "Laufen" },
        ],
      },
      {
        name: "Sprechen",
        timeMinutes: 15,
        tasks: [
          { prompt: "Stellen Sie sich vor, Sie beschweren sich in einem Hotel.", promptEn: "Imagine you are complaining at a hotel.", type: "speaking", answer: "Das Zimmer ist laut." },
          { prompt: "Beantworten Sie die Frage des Pruefers.", promptEn: "Answer the examiner's question.", type: "speaking", answer: "Warum?" },
        ],
      },
    ],
    totalMinutes: 155,
  },
  delfB1: {
    board: "delf",
    level: "B1",
    title: "DELF B1 Mock Exam (French)",
    sections: [
      {
        name: "Comprehension de l'oral",
        timeMinutes: 25,
        tasks: [
          { prompt: "Ecoutez l'audio et choisissez la bonne reponse.", promptEn: "Listen to the audio and choose the correct answer.", type: "multiple_choice", answer: "La bonne reponse" },
          { prompt: "Que dit le locuteur a propos de l'image?", promptEn: "What does the speaker say about the picture?", type: "gap_fill", answer: "Il decrit la scene." },
          { prompt: "Quel est le sujet principal?", promptEn: "What is the main topic?", type: "multiple_choice", answer: "La meteo" },
          { prompt: "Completez les notes.", promptEn: "Complete the notes.", type: "gap_fill", answer: "Nom, heure, lieu" },
        ],
      },
      {
        name: "Comprehension des ecrits",
        timeMinutes: 45,
        tasks: [
          { prompt: "Lisez le texte et repondez aux questions.", promptEn: "Read the text and answer the questions.", type: "reading", answer: "Voir ci-dessous" },
          { prompt: "Quelle information est importante?", promptEn: "Which information is important?", type: "multiple_choice", answer: "Les details pertinents" },
          { prompt: "Vrai ou faux: Le texte mentionne un concert.", promptEn: "True or false: The text mentions a concert.", type: "gap_fill", answer: "faux" },
          { prompt: "Completez le dialogue.", promptEn: "Complete the dialogue.", type: "gap_fill", answer: "Voir modele" },
        ],
      },
      {
        name: "Production ecrite",
        timeMinutes: 45,
        tasks: [
          { prompt: "Ecrivez un court commentaire (40-60 mots) sur le theme: L'environnement au quotidien.", promptEn: "Write a short comment (40-60 words) on the topic: Environment in daily life.", type: "writing", answer: "Modele apres l'examen." },
          { prompt: "Quels arguments sont mentionnes?", promptEn: "Which arguments are mentioned?", type: "multiple_choice", answer: "Protection de l'environnement, economies" },
        ],
      },
      {
        name: "Production orale",
        timeMinutes: 15,
        tasks: [
          { prompt: "Planifiez ensemble: Vous et votre partenaire planifiez un week-end a Paris.", promptEn: "Plan together: You and your partner plan a weekend in Paris.", type: "speaking", answer: "Modele de dialogue apres l'examen." },
          { prompt: "Imaginez que vous etes a la gare. Demandez le quai.", promptEn: "Imagine you are at the train station. Ask for the platform.", type: "speaking", answer: "Quai 3, s'il vous plait." },
        ],
      },
    ],
    totalMinutes: 130,
  },
  deleB1: {
    board: "dele",
    level: "B1",
    title: "DELE B1 Mock Exam (Spanish)",
    sections: [
      {
        name: "Comprension de lectura",
        timeMinutes: 50,
        tasks: [
          { prompt: "Lee el texto y responde a las preguntas.", promptEn: "Read the text and answer the questions.", type: "reading", answer: "Ver abajo" },
          { prompt: "Cual informacion es importante?", promptEn: "Which information is important?", type: "multiple_choice", answer: "Los detalles relevantes" },
          { prompt: "Verdadero o falso: El texto menciona un concierto.", promptEn: "True or false: The text mentions a concert.", type: "gap_fill", answer: "falso" },
          { prompt: "Completa el dialogo.", promptEn: "Complete the dialogue.", type: "gap_fill", answer: "Ver modelo" },
        ],
      },
      {
        name: "Comprension auditiva",
        timeMinutes: 40,
        tasks: [
          { prompt: "Escucha y elige la respuesta correcta.", promptEn: "Listen and choose the correct answer.", type: "multiple_choice", answer: "Respuesta correcta" },
          { prompt: "Que dice el hablante sobre la imagen?", promptEn: "What does the speaker say about the picture?", type: "gap_fill", answer: "Parece feliz." },
          { prompt: "Cual es el tema principal?", promptEn: "What is the main topic?", type: "multiple_choice", answer: "Planificacion de viaje" },
          { prompt: "Completa las notas.", promptEn: "Complete the notes.", type: "gap_fill", answer: "Nombre, hora, lugar" },
        ],
      },
      {
        name: "Expresion e interaccion escritas",
        timeMinutes: 45,
        tasks: [
          { prompt: "Escribe un breve comentario (40-60 palabras) sobre el tema: Sostenibilidad en la vida diaria.", promptEn: "Write a short comment (40-60 words) on the topic: Sustainability in daily life.", type: "writing", answer: "Respuesta modelo despues del examen." },
          { prompt: "Que argumentos se mencionan?", promptEn: "Which arguments are mentioned?", type: "multiple_choice", answer: "Proteccion del medio ambiente, ahorro de costes" },
        ],
      },
      {
        name: "Expresion e interaccion orales",
        timeMinutes: 15,
        tasks: [
          { prompt: "Planifica juntos: Tu y tu companero planificais un fin de semana en Madrid.", promptEn: "Plan together: You and your partner plan a weekend in Madrid.", type: "speaking", answer: "Modelo de dialogo despues del examen." },
          { prompt: "Imagina que estas en la estacion. Pregunta por el anden.", promptEn: "Imagine you are at the train station. Ask for the platform.", type: "speaking", answer: "Anden 3, por favor." },
        ],
      },
    ],
    totalMinutes: 150,
  },
  cilsB1: {
    board: "cils",
    level: "B1",
    title: "CILS B1 Mock Exam (Italian)",
    sections: [
      {
        name: "Ascolto",
        timeMinutes: 30,
        tasks: [
          { prompt: "Ascolta e scegli la risposta corretta.", promptEn: "Listen and choose the correct answer.", type: "multiple_choice", answer: "Risposta corretta" },
          { prompt: "Cosa dice il parlante sull'immagine?", promptEn: "What does the speaker say about the picture?", type: "gap_fill", answer: "Sembra felice." },
          { prompt: "Qual e il tema principale?", promptEn: "What is the main topic?", type: "multiple_choice", answer: "Pianificazione del viaggio" },
          { prompt: "Completa le note.", promptEn: "Complete the notes.", type: "gap_fill", answer: "Nome, ora, luogo" },
        ],
      },
      {
        name: "Lettura",
        timeMinutes: 50,
        tasks: [
          { prompt: "Leggi il testo e rispondi alle domande.", promptEn: "Read the text and answer the questions.", type: "reading", answer: "Vedi sotto" },
          { prompt: "Quale informazione e importante?", promptEn: "Which information is important?", type: "multiple_choice", answer: "I dettagli rilevanti" },
          { prompt: "Vero o falso: Il testo menziona un concerto.", promptEn: "True or false: The text mentions a concert.", type: "gap_fill", answer: "falso" },
          { prompt: "Completa il dialogo.", promptEn: "Complete the dialogue.", type: "gap_fill", answer: "Vedi modello" },
        ],
      },
      {
        name: "Produzione scritta",
        timeMinutes: 45,
        tasks: [
          { prompt: "Scrivi un breve commento (40-60 parole) sul tema: Sostenibilita nella vita quotidiana.", promptEn: "Write a short comment (40-60 words) on the topic: Sustainability in daily life.", type: "writing", answer: "Risposta modello dopo l'esame." },
          { prompt: "Quali argomenti vengono menzionati?", promptEn: "Which arguments are mentioned?", type: "multiple_choice", answer: "Protezione dell'ambiente, risparmio di costi" },
        ],
      },
      {
        name: "Produzione orale",
        timeMinutes: 15,
        tasks: [
          { prompt: "Pianificate insieme: Tu e il tuo partner pianificate un weekend a Roma.", promptEn: "Plan together: You and your partner plan a weekend in Rome.", type: "speaking", answer: "Modello di dialogo dopo l'esame." },
          { prompt: "Immagina di essere alla stazione. Chiedi il binario.", promptEn: "Imagine you are at the train station. Ask for the platform.", type: "speaking", answer: "Binario 3, per favore." },
        ],
      },
    ],
    totalMinutes: 140,
  },
};

export async function POST(request: Request) {
  try {
    if (!originAllowed(request)) {
      return apiError(403, "bad_origin", "This app does not accept requests from that page.");
    }
    if (!isAiConfigured()) {
      return apiError(503, "ai_not_configured", "Add NVIDIA_API_KEY to .env.local, then restart the app.");
    }

    const body = await readJson(request);
    if (!body.ok) return apiError(400, "invalid_json", "The request was not valid JSON.");
    const data = body.data as { board?: string; level?: string; language?: { code?: string; name?: string; locale?: string | null } };
    const board = (data.board ?? "goethe").toString().toLowerCase();
    const level = (data.level ?? "B1").toString();
    const languageName = data.language?.name || "German";
    const languageCode = data.language?.code || "de";

    const key = `${board}${level}` as keyof typeof STATIC_EXAMS;
    const exam = STATIC_EXAMS[key];

    if (!exam) {
      const fallbackKey = `${board}B1`;
      if (STATIC_EXAMS[fallbackKey]) {
        return NextResponse.json({ ...STATIC_EXAMS[fallbackKey], level, board });
      }
      // Generate a generic CEFR mock exam for unsupported boards/languages.
      try {
        const raw = await nvidiaJsonCompletion([
          { role: "system", content: "You generate CEFR language mock exams. Return only JSON with keys title, sections, totalMinutes. sections is an array of {name,timeMinutes,tasks}. tasks is an array of {prompt,promptEn,type,answer}. Use 4 sections and 3 tasks each. Prompts must be in the target language with English glosses." },
          { role: "user", content: `Language: ${languageName} (${languageCode}). Level: ${level}. Board: ${board}. Create a CEFR mock exam.` },
        ], 1800);
        const json = JSON.parse(raw.slice(raw.indexOf("{"), raw.lastIndexOf("}") + 1));
        return NextResponse.json({ board, level, title: json.title || `${board} ${level} Mock Exam`, sections: json.sections || [], totalMinutes: json.totalMinutes || 90 });
      } catch {
        const generic = {
          board,
          level,
          title: `${languageName} ${level} CEFR Mock Exam`,
          sections: [
            { name: "Reading", timeMinutes: 30, tasks: [{ prompt: `Read a short ${languageName} text.`, promptEn: "Read a short text.", type: "reading", answer: "See key." }] },
            { name: "Listening", timeMinutes: 20, tasks: [{ prompt: `Listen to a ${languageName} dialogue.`, promptEn: "Listen to a dialogue.", type: "multiple_choice", answer: "Correct option." }] },
            { name: "Writing", timeMinutes: 30, tasks: [{ prompt: `Write a short text in ${languageName}.`, promptEn: "Write a short text.", type: "writing", answer: "Model answer." }] },
            { name: "Speaking", timeMinutes: 15, tasks: [{ prompt: `Speak about a topic in ${languageName}.`, promptEn: "Speak about a topic.", type: "speaking", answer: "Model answer." }] },
          ],
          totalMinutes: 95,
        };
        return NextResponse.json(generic);
      }
    }

    return NextResponse.json({ ...exam, level, board });
  } catch (error) {
    console.error("[exam/mock] failed:", error);
    return apiError(500, "exam_failed", "Could not load the mock exam.", true);
  }
}