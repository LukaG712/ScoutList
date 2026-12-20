import { NextRequest, NextResponse } from "next/server";
import { GoogleGenAI } from "@google/genai";
import { verifyBearerToken } from "@/lib/firebase-admin";
import type { DiscoveredProduct, DiscoverResponse } from "@/types/wishlist";

function extractJsonBlock(raw: string): { summary?: string; candidates?: DiscoveredProduct[] } {
  const cleaned = raw
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/```\s*$/i, "")
    .trim();

  try {
    return JSON.parse(cleaned);
  } catch {
    const start = cleaned.indexOf("{");
    const end = cleaned.lastIndexOf("}");
    if (start !== -1 && end > start) {
      return JSON.parse(cleaned.slice(start, end + 1));
    }
    throw new Error("Could not parse structured product results from AI response.");
  }
}

export async function POST(req: NextRequest) {
  try {
    await verifyBearerToken(req.headers.get("authorization"));
  } catch {
    return NextResponse.json({ error: "Sign in required to run AI product search." }, { status: 401 });
  }

  const apiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;
  if (!apiKey) {
    return NextResponse.json(
      {
        error: "AI search is not configured yet on this server (missing GEMINI_API_KEY). You can still add items manually or by URL.",
      },
      { status: 503 }
    );
  }

  let body: { query?: string; budget?: string; currency?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON request body." }, { status: 400 });
  }

  const query = (body.query || "").trim();
  if (!query || query.length > 300) {
    return NextResponse.json({ error: "Please enter a search query (1-300 characters)." }, { status: 400 });
  }

  const budget = (body.budget || "").trim().slice(0, 60);
  const currency = (body.currency || "EUR").trim().slice(0, 10);

  const prompt = [
    `You are a meticulous product researcher helping a user find the best items to add to their personal wishlist.`,
    `User query: "${query}"`,
    budget ? `Target budget: ${budget} (${currency})` : `Preferred currency: ${currency}`,
    `Use Google Search to find current, real, well-reviewed products available now.`,
    `Return ONLY valid JSON (no markdown fences) with this exact shape:`,
    `{`,
    `  "summary": "1-2 sentence buying advice summary",`,
    `  "candidates": [`,
    `    {`,
    `      "title": "Exact product name & model",`,
    `      "description": "Concise 1-2 sentence overview",`,
    `      "priceEstimate": "Approximate price with currency symbol, e.g. €149",`,
    `      "url": "Best direct product or review URL from search results",`,
    `      "bestFor": "Short tag like 'Best Overall' or 'Best Value'",`,
    `      "pros": ["Up to 3 concise pros"],`,
    `      "cons": ["Up to 2 concise trade-offs"],`,
    `      "specs": ["Up to 4 key specs"]`,
    `    }`,
    `  ]`,
    `}`,
    `Include 3 to 5 distinct, real candidates.`,
  ].join("\n");

  try {
    const ai = new GoogleGenAI({ apiKey });
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: prompt,
      config: {
        tools: [{ googleSearch: {} }],
        temperature: 0.3,
      },
    });

    const text = response.text || "";
    const parsed = extractJsonBlock(text);

    const groundingChunks =
      response.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
    const groundingSources = groundingChunks
      .map((chunk) => ({
        title: chunk.web?.title || "Source",
        uri: chunk.web?.uri || "",
      }))
      .filter((s) => s.uri.startsWith("http"))
      .slice(0, 8);

    const candidates: DiscoveredProduct[] = (parsed.candidates || [])
      .slice(0, 5)
      .map((c) => ({
        title: String(c.title || "Untitled product").slice(0, 160),
        description: String(c.description || "").slice(0, 1000),
        priceEstimate: String(c.priceEstimate || "Price varies").slice(0, 60),
        url: typeof c.url === "string" && c.url.startsWith("http") ? c.url.slice(0, 2048) : "",
        bestFor: c.bestFor ? String(c.bestFor).slice(0, 40) : undefined,
        pros: Array.isArray(c.pros) ? c.pros.map((p) => String(p).slice(0, 120)).slice(0, 4) : [],
        cons: Array.isArray(c.cons) ? c.cons.map((p) => String(p).slice(0, 120)).slice(0, 4) : [],
        specs: Array.isArray(c.specs) ? c.specs.map((p) => String(p).slice(0, 100)).slice(0, 5) : [],
      }));

    const result: DiscoverResponse = {
      query,
      summary: String(parsed.summary || "").slice(0, 500),
      candidates,
      groundingSources,
    };

    return NextResponse.json(result);
  } catch (err) {
    console.error("AI discover error:", err);
    return NextResponse.json(
      { error: "Failed to search for products. Please try again." },
      { status: 500 }
    );
  }
}
