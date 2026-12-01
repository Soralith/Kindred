import { NextResponse } from "next/server";

export const revalidate = 3600;

export async function GET() {
  try {
    const response = await fetch("https://openrouter.ai/api/v1/models", { next: { revalidate: 3600 } });
    if (!response.ok) throw new Error(`OpenRouter model list responded with ${response.status}`);
    const data = await response.json();
    const models = Array.isArray(data?.data)
      ? data.data
          .filter((model: { id?: unknown; name?: unknown }) => typeof model.id === "string")
          .map((model: { id: string; name?: string }) => ({ id: model.id, name: model.name || model.id }))
          .sort((a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name))
      : [];
    return NextResponse.json({ models }, { headers: { "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400" } });
  } catch (error) {
    console.error("Could not load OpenRouter model list:", error);
    return NextResponse.json({ error: "Could not load OpenRouter models." }, { status: 502 });
  }
}
