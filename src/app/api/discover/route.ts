import { NextRequest, NextResponse } from "next/server";
import { GoogleGenAI } from "@google/genai";
import { verifyBearerToken } from "@/lib/firebase-admin";
import { AI_PROVIDERS, type AIProviderId } from "@/lib/ai-providers";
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

async function searchGitHubRepos(query: string, githubToken?: string): Promise<DiscoveredProduct[]> {
  try {
    const headers: Record<string, string> = {
      Accept: "application/vnd.github+json",
      "User-Agent": "ScoutList-Wishlist/1.0",
    };
    if (githubToken) {
      headers.Authorization = `Bearer ${githubToken}`;
    }
    const res = await fetch(
      `https://api.github.com/search/repositories?q=${encodeURIComponent(query)}&sort=stars&order=desc&per_page=4`,
      { headers, signal: AbortSignal.timeout(7000) }
    );
    if (!res.ok) return [];
    const data = await res.json();
    const items = Array.isArray(data.items) ? data.items : [];
    return items.map((repo: Record<string, unknown>) => ({
      title: String(repo.full_name || repo.name || "GitHub Repo").slice(0, 160),
      description: String(repo.description || "Open-source repository on GitHub.").slice(0, 1000),
      priceEstimate: "Open Source (Free)",
      url: String(repo.html_url || "").slice(0, 2048),
      bestFor: `GitHub ★ ${Number(repo.stargazers_count || 0).toLocaleString()}`,
      pros: [
        repo.language ? `Built with ${String(repo.language)}` : "Open-source codebase",
        "Inspectable & self-hostable",
      ],
      cons: ["Requires setup/self-hosting if not hosted"],
      specs: [
        `Stars: ${Number(repo.stargazers_count || 0).toLocaleString()}`,
        ...(repo.license && typeof repo.license === "object" && (repo.license as Record<string, unknown>).spdx_id
          ? [`License: ${String((repo.license as Record<string, unknown>).spdx_id)}`]
          : []),
      ],
    }));
  } catch {
    return [];
  }
}

async function callOpenAICompatible(
  baseUrl: string,
  apiKey: string,
  model: string,
  prompt: string,
  extraHeaders?: Record<string, string>
): Promise<string> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(extraHeaders || {}),
  };
  if (apiKey) {
    headers.Authorization = `Bearer ${apiKey}`;
  }

  const res = await fetch(baseUrl, {
    method: "POST",
    headers,
    body: JSON.stringify({
      model,
      messages: [
        {
          role: "system",
          content: "You are a precise product researcher. Return ONLY valid JSON matching the requested schema.",
        },
        { role: "user", content: prompt },
      ],
      temperature: 0.3,
    }),
    signal: AbortSignal.timeout(30000),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(`Provider HTTP ${res.status}: ${errText.slice(0, 200)}`);
  }

  const json = await res.json();
  return String(json.choices?.[0]?.message?.content || "");
}

async function callAnthropic(apiKey: string, model: string, prompt: string): Promise<string> {
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": apiKey,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model,
      max_tokens: 2048,
      messages: [{ role: "user", content: prompt }],
      temperature: 0.3,
    }),
    signal: AbortSignal.timeout(30000),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(`Anthropic HTTP ${res.status}: ${errText.slice(0, 200)}`);
  }

  const json = await res.json();
  return String(json.content?.[0]?.text || "");
}

export async function POST(req: NextRequest) {
  try {
    await verifyBearerToken(req.headers.get("authorization"));
  } catch {
    return NextResponse.json({ error: "Sign in required to run AI product search." }, { status: 401 });
  }

  let body: {
    query?: string;
    budget?: string;
    currency?: string;
    provider?: AIProviderId;
    model?: string;
    apiKey?: string;
    customBaseUrl?: string;
    includeGitHubRepos?: boolean;
    githubToken?: string;
  };

  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON request body." }, { status: 400 });
  }

  const query = (body.query || "").trim();
  if (!query || query.length > 300) {
    return NextResponse.json({ error: "Please enter a search query (1-300 characters)." }, { status: 400 });
  }

  const providerId: AIProviderId = body.provider || "gemini";
  const providerMeta = AI_PROVIDERS.find((p) => p.id === providerId) || AI_PROVIDERS[0];
  const model = (body.model || providerMeta.defaultModel).trim().slice(0, 120);
  const budget = (body.budget || "").trim().slice(0, 60);
  const currency = (body.currency || "EUR").trim().slice(0, 10);

  const serverFallbackKey =
    providerId === "gemini"
      ? process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || ""
      : providerId === "opencode"
      ? process.env.OPENCODE_API_KEY || ""
      : providerId === "openrouter"
      ? process.env.OPENROUTER_API_KEY || ""
      : providerId === "groq"
      ? process.env.GROQ_API_KEY || ""
      : providerId === "openai"
      ? process.env.OPENAI_API_KEY || ""
      : providerId === "anthropic"
      ? process.env.ANTHROPIC_API_KEY || ""
      : "";

  const apiKey = (body.apiKey || serverFallbackKey || "").trim();

  if (providerMeta.requiresKey && !apiKey) {
    return NextResponse.json(
      {
        error: `No API key configured for ${providerMeta.name}. Open Settings (gear icon) to add your key or switch to another provider.`,
      },
      { status: 400 }
    );
  }

  const prompt = [
    `You are a meticulous product researcher helping a user find the best items to add to their personal wishlist.`,
    `User query: "${query}"`,
    budget ? `Target budget: ${budget} (${currency})` : `Preferred currency: ${currency}`,
    `Find current, real, well-reviewed products or tools matching this request.`,
    `Return ONLY valid JSON (no markdown fences) with this exact shape:`,
    `{`,
    `  "summary": "1-2 sentence buying advice summary",`,
    `  "candidates": [`,
    `    {`,
    `      "title": "Exact product name & model",`,
    `      "description": "Concise 1-2 sentence overview",`,
    `      "priceEstimate": "Approximate price with currency symbol, e.g. €149",`,
    `      "url": "Direct product or review URL",`,
    `      "bestFor": "Short tag like 'Best Overall' or 'Best Value'",`,
    `      "pros": ["Up to 3 concise pros"],`,
    `      "cons": ["Up to 2 concise trade-offs"],`,
    `      "specs": ["Up to 4 key specs"]`,
    `    }`,
    `  ]`,
    `}`,
    `Include 3 to 5 distinct, real candidates.`,
  ].join("\n");

  const githubPromise = body.includeGitHubRepos
    ? searchGitHubRepos(query, body.githubToken)
    : Promise.resolve([]);

  try {
    let rawText = "";
    let groundingSources: { title: string; uri: string }[] = [];

    if (providerId === "gemini") {
      const ai = new GoogleGenAI({ apiKey });
      const response = await ai.models.generateContent({
        model,
        contents: prompt,
        config: {
          tools: [{ googleSearch: {} }],
          temperature: 0.3,
        },
      });
      rawText = response.text || "";
      const groundingChunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
      groundingSources = groundingChunks
        .map((chunk) => ({
          title: chunk.web?.title || "Source",
          uri: chunk.web?.uri || "",
        }))
        .filter((s) => s.uri.startsWith("http"))
        .slice(0, 8);
    } else if (providerId === "anthropic") {
      rawText = await callAnthropic(apiKey, model, prompt);
    } else {
      const baseUrl =
        providerId === "custom"
          ? (body.customBaseUrl || providerMeta.baseUrl || "").trim()
          : providerMeta.baseUrl || "";
      if (!baseUrl.startsWith("http://") && !baseUrl.startsWith("https://")) {
        return NextResponse.json({ error: "Invalid custom provider base URL." }, { status: 400 });
      }
      const extraHeaders =
        providerId === "openrouter"
          ? { "HTTP-Referer": "https://scoutlist.app", "X-Title": "ScoutList" }
          : undefined;
      rawText = await callOpenAICompatible(baseUrl, apiKey, model, prompt, extraHeaders);
    }

    const parsed = extractJsonBlock(rawText);
    const ghRepos = await githubPromise;

    const aiCandidates: DiscoveredProduct[] = (parsed.candidates || [])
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
      candidates: [...aiCandidates, ...ghRepos],
      groundingSources,
    };

    return NextResponse.json(result);
  } catch (err) {
    console.error("AI discover error:", err);
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? `Provider error (${providerMeta.name}): ${err.message}`
            : "Failed to search for products. Please try again.",
      },
      { status: 500 }
    );
  }
}
