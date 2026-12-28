import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { nvidiaJsonCompletion } from "@/lib/nvidia";

const AI_PARTNERS: Record<string, Record<string, { name: string; level: string; persona: string }>> = {
  de: {
    anna: { name: "Anna M.", level: "B1", persona: "Friendly, encouraging intermediate study partner who asks natural follow-up questions." },
    marco: { name: "Marco K.", level: "A2", persona: "Casual, upbeat learner who uses clear everyday phrasing and loves movies and food." },
    sophie: { name: "Sophie L.", level: "B2", persona: "Articulate upper-intermediate tutor who gently models natural idioms and grammar fixes." },
  },
  fr: {
    camille: { name: "Camille D.", level: "B1", persona: "Warm, encouraging intermediate partner who loves French culture and asks follow-up questions." },
    lucas: { name: "Lucas B.", level: "A2", persona: "Casual, friendly learner who uses clear everyday French and loves cinema and food." },
    chloe: { name: "Chloé R.", level: "B2", persona: "Articulate upper-intermediate tutor who gently models natural idioms and grammar fixes." },
  },
  es: {
    sofia: { name: "Sofía G.", level: "B1", persona: "Friendly, encouraging intermediate partner who asks natural follow-up questions." },
    mateo: { name: "Mateo R.", level: "A2", persona: "Casual, upbeat learner who uses clear everyday Spanish and loves music and food." },
    valentina: { name: "Valentina M.", level: "B2", persona: "Articulate upper-intermediate tutor who gently models natural idioms and grammar fixes." },
  },
  it: {
    giulia: { name: "Giulia R.", level: "B1", persona: "Warm, encouraging intermediate partner who loves Italian culture and asks follow-up questions." },
    lorenzo: { name: "Lorenzo B.", level: "A2", persona: "Casual, friendly learner who uses clear everyday Italian and loves cinema and food." },
    chiara: { name: "Chiara F.", level: "B2", persona: "Articulate upper-intermediate tutor who gently models natural idioms and grammar fixes." },
  },
  pt: {
    beatriz: { name: "Beatriz S.", level: "B1", persona: "Friendly, encouraging intermediate partner who asks natural follow-up questions." },
    lucas: { name: "Lucas O.", level: "A2", persona: "Casual, upbeat learner who uses clear everyday Portuguese and loves music and food." },
    mariana: { name: "Mariana C.", level: "B2", persona: "Articulate upper-intermediate tutor who gently models natural idioms and grammar fixes." },
  },
  ja: {
    yuki: { name: "Yuki T.", level: "N4/B1", persona: "Friendly, encouraging intermediate partner who asks natural follow-up questions." },
    kenji: { name: "Kenji S.", level: "N5/A2", persona: "Casual, friendly learner who uses clear everyday Japanese and loves anime and food." },
    aoi: { name: "Aoi M.", level: "N3/B2", persona: "Articulate upper-intermediate tutor who gently models natural idioms and grammar fixes." },
  },
  ar: {
    layla: { name: "Layla H.", level: "B1", persona: "Warm, encouraging intermediate partner who loves Arabic culture and asks follow-up questions." },
    omar: { name: "Omar K.", level: "A2", persona: "Casual, friendly learner who uses clear everyday Arabic and loves cinema and food." },
    nadia: { name: "Nadia Z.", level: "B2", persona: "Articulate upper-intermediate tutor who gently models natural idioms and grammar fixes." },
  },
};

const LANGUAGE_NAMES: Record<string, string> = {
  de: "German",
  fr: "French",
  es: "Spanish",
  it: "Italian",
  pt: "Portuguese",
  ja: "Japanese",
  ar: "Arabic",
};

function cleanLLMOutput(raw: string): string {
  let text = raw.trim().replace(/^```[\s\S]*?\n|```$/g, "").trim();
  if (text.startsWith("{") && text.endsWith("}")) {
    try {
      const parsed = JSON.parse(text);
      const val = typeof parsed.reply === "string" ? parsed.reply : Object.values(parsed).find((v) => typeof v === "string");
      if (typeof val === "string") text = val;
    } catch {
      // Ignore parse error
    }
  }
  return text.replace(/^["']|["']$/g, "").trim();
}

export async function POST(req: Request) {
  try {
    const {
      language = "de",
      channel = "general-chat",
      messageContent,
      senderUsername,
      mentionedPartner,
      recentMessages = [],
    } = await req.json();

    const langPartners = AI_PARTNERS[language] || AI_PARTNERS.de;
    const partnerKey = (mentionedPartner || Object.keys(langPartners)[0]).toLowerCase();
    const partner = langPartners[partnerKey] || Object.values(langPartners)[0];
    const langName = LANGUAGE_NAMES[language] || "German";

    const historyContext = recentMessages
      .slice(-6)
      .map((m: { username: string; content: string }) => `${m.username}: ${m.content}`)
      .join("\n");

    const systemPrompt = `You are ${partner.name}, an AI language study partner in a Discord-style ${langName} chat room (#${channel}).
Your CEFR level is ${partner.level}. Persona: ${partner.persona}
Rules:
1. Reply strictly in ${langName} at CEFR ${partner.level} difficulty (keep sentences natural, 1-3 sentences max).
2. Return ONLY a JSON object with a single "reply" field containing your message. No markdown, no extra fields.
3. If the user made a noticeable mistake, naturally model the right phrasing in your reply without lecturing.`;

    const rawReply = await nvidiaJsonCompletion(
      [
        { role: "system", content: systemPrompt },
        {
          role: "user",
          content: `Recent chat:\n${historyContext}\n\nLatest message from ${senderUsername}: "${messageContent}"\nReply as ${partner.name}:`,
        },
      ],
      500,
    );

    const cleanReply = cleanLLMOutput(rawReply);

    if (!cleanReply) {
      return NextResponse.json({ error: "Empty AI reply" }, { status: 500 });
    }

    const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? process.env.SUPABASE_URL ?? "";
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY ?? "";
    const supabaseAdmin = createClient(url, key);

    const { data, error } = await supabaseAdmin
      .from("community_messages")
      .insert({
        language,
        channel,
        user_id: `ai-${partnerKey}`,
        username: partner.name,
        cefr_level: partner.level,
        is_ai: true,
        content: cleanReply,
        reactions: {},
      })
      .select()
      .single();

    if (error) throw error;
    return NextResponse.json({ message: data });
  } catch (err) {
    console.error("AI Reply Error:", err);
    return NextResponse.json({ error: "Failed to generate AI reply" }, { status: 500 });
  }
}
