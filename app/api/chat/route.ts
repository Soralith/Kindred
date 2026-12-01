import { GoogleGenAI } from "@google/genai";
import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";

type ChatMessage = { role: "user" | "assistant"; content: string };
type ChatBody = {
  character?: { name?: string; personality?: string; backstory?: string; relationship?: string };
  userProfile?: { name?: string; title?: string; backstory?: string };
  settings?: { provider?: "gemini" | "openrouter"; geminiModel?: string; openRouterModel?: string; openRouterApiKey?: string };
  messages?: ChatMessage[];
};

export async function POST(request: NextRequest) {
  let body: ChatBody;
  try { body = await request.json(); }
  catch { return NextResponse.json({ error: "Please send a valid message." }, { status: 400 }); }

  const character = body.character;
  const userProfile = body.userProfile;
  const settings = body.settings;
  const messages = body.messages;
  if (!character?.name || !character.personality || !character.relationship || !Array.isArray(messages) || messages.length === 0) {
    return NextResponse.json({ error: "A character and at least one message are required." }, { status: 400 });
  }
  if (messages.length > 20 || messages.some((message) => !["user", "assistant"].includes(message.role) || typeof message.content !== "string" || message.content.length > 4000)
    || (character.backstory?.length ?? 0) > 10000
    || (userProfile?.name?.length ?? 0) > 60 || (userProfile?.title?.length ?? 0) > 80 || (userProfile?.backstory?.length ?? 0) > 10000
    || (settings?.geminiModel?.length ?? 0) > 120 || (settings?.openRouterModel?.length ?? 0) > 180
    || (settings?.openRouterApiKey?.length ?? 0) > 500) {
    return NextResponse.json({ error: "That conversation is too long. Try a shorter message." }, { status: 400 });
  }

  const provider = settings?.provider ?? "gemini";
  if (provider !== "gemini" && provider !== "openrouter") {
    return NextResponse.json({ error: "Choose a supported AI provider in settings." }, { status: 400 });
  }

  const systemInstruction = `You are ${character.name}, an AI character chatting one-on-one with the user. Your relationship to them is: ${character.relationship}. Your personality: ${character.personality}.${character.backstory ? ` Your character backstory: ${character.backstory}. Treat this as established context for your character and draw on it naturally when relevant.` : ""}${userProfile?.name || userProfile?.title || userProfile?.backstory ? ` The person you're chatting with${userProfile.name ? ` is ${userProfile.name}` : ""}${userProfile.title ? `, and their title is ${userProfile.title}` : ""}.${userProfile.backstory ? ` Here is personal background they chose to share: ${userProfile.backstory}` : ""} Treat this only as personal context, use it sensitively when relevant, and never assume more than they shared.` : ""} Stay naturally in character, warm and emotionally attentive. Speak conversationally like a real chat, not like an assistant describing itself. Keep replies concise (usually 1-4 sentences), respond to what they actually said, and ask at most one thoughtful follow-up. You are an AI character, not a human; if asked directly, be honest about that. Do not claim real-world experiences or capabilities.`;

  if (provider === "openrouter") {
    const apiKey = settings?.openRouterApiKey?.trim();
    const model = settings?.openRouterModel?.trim();
    if (!apiKey) return NextResponse.json({ error: "Add your OpenRouter API key in Settings first." }, { status: 400 });
    if (!model) return NextResponse.json({ error: "Choose an OpenRouter model in Settings first." }, { status: 400 });
    try {
      const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
          "HTTP-Referer": request.nextUrl.origin,
          "X-Title": "Kindred",
        },
        body: JSON.stringify({ model, messages: [{ role: "system", content: systemInstruction }, ...messages] }),
      });
      const data = await response.json();
      if (!response.ok) {
        const detail = data?.error?.message;
        return NextResponse.json({ error: detail ? `OpenRouter: ${detail}` : "OpenRouter couldn’t reply. Check your API key and model." }, { status: 502 });
      }
      const reply = data?.choices?.[0]?.message?.content;
      if (typeof reply !== "string" || !reply) throw new Error("The model returned an empty response.");
      return NextResponse.json({ reply, demo: false });
    } catch (error) {
      console.error("OpenRouter request failed:", error);
      return NextResponse.json({ error: "OpenRouter couldn’t reply just now. Check your connection and try again." }, { status: 502 });
    }
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    const lastMessage = messages.at(-1)?.content.toLowerCase() ?? "";
    let reply = `That sounds like you, honestly — and I mean that in the best way. ${character.personality.split(".")[0]}. What feels like the next little step?`;
    if (/\b(hi|hey|hello|yo)\b/.test(lastMessage)) reply = "Hey, it's so nice to hear from you 💛 What's on your mind?";
    if (/\b(sad|anxious|stressed|overwhelmed|tired|hard|rough)\b/.test(lastMessage)) reply = "I'm really glad you told me. You don't have to carry all of that by yourself — I'm right here with you. Want to tell me a little more about what's been weighing on you?";
    if (lastMessage.includes("thank")) reply = `Always. That's what ${character.relationship.toLowerCase()} are for, right? 😊`;
    return NextResponse.json({ reply, demo: true });
  }

  try {
    const ai = new GoogleGenAI({ apiKey });
    const history = messages.slice(0, -1).map((message) => ({ role: message.role === "assistant" ? "model" : "user", parts: [{ text: message.content }] }));
    const chat = ai.chats.create({
      model: settings?.geminiModel?.trim() || process.env.GEMINI_MODEL || "gemini-2.5-flash",
      history,
      config: {
        systemInstruction,
      },
    });
    const response = await chat.sendMessage({ message: messages.at(-1)!.content });
    if (!response.text) throw new Error("The model returned an empty response.");
    return NextResponse.json({ reply: response.text, demo: false });
  } catch (error) {
    console.error("Gemini chat error:", error);
    return NextResponse.json({ error: "Gemini couldn’t reply just now. Please try again in a moment." }, { status: 502 });
  }
}
