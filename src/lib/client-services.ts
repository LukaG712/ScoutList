"use client";

import { GoogleGenAI } from "@google/genai";
import { AI_PROVIDERS, type AIProviderId } from "@/lib/ai-providers";
import type { DiscoveredProduct, DiscoverResponse, Wishlist, WishlistItem } from "@/types/wishlist";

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
    };
    if (githubToken) {
      headers.Authorization = `Bearer ${githubToken}`;
    }
    const res = await fetch(
      `https://api.github.com/search/repositories?q=${encodeURIComponent(query)}&sort=stars&order=desc&per_page=4`,
      { headers }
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

export async function discoverProductsOnDevice(params: {
  query: string;
  budget: string;
  currency: string;
  provider: AIProviderId;
  model: string;
  apiKey: string;
  customBaseUrl: string;
  includeGitHubRepos: boolean;
  githubToken: string;
}): Promise<DiscoverResponse> {
  const providerMeta = AI_PROVIDERS.find((p) => p.id === params.provider) || AI_PROVIDERS[0];
  const model = (params.model || providerMeta.defaultModel).trim();
  const apiKey = (params.apiKey || "").trim();

  if (providerMeta.requiresKey && !apiKey) {
    throw new Error(
      `No API key configured for ${providerMeta.name}. Open Settings (gear icon) to add your key or switch to another provider.`
    );
  }

  const prompt = [
    `You are a meticulous product researcher helping a user find the best items to add to their personal wishlist.`,
    `User query: "${params.query}"`,
    params.budget ? `Target budget: ${params.budget} (${params.currency})` : `Preferred currency: ${params.currency}`,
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

  const githubPromise = params.includeGitHubRepos
    ? searchGitHubRepos(params.query, params.githubToken)
    : Promise.resolve([]);

  let rawText = "";
  let groundingSources: { title: string; uri: string }[] = [];

  if (params.provider === "gemini") {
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
  } else if (params.provider === "anthropic") {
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
    });
    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      throw new Error(`Anthropic HTTP ${res.status}: ${errText.slice(0, 200)}`);
    }
    const json = await res.json();
    rawText = String(json.content?.[0]?.text || "");
  } else {
    const baseUrl =
      params.provider === "custom"
        ? (params.customBaseUrl || providerMeta.baseUrl || "").trim()
        : providerMeta.baseUrl || "";
    if (!baseUrl.startsWith("http://") && !baseUrl.startsWith("https://")) {
      throw new Error("Invalid custom provider base URL.");
    }
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      ...(params.provider === "openrouter"
        ? { "HTTP-Referer": "https://scoutlist.app", "X-Title": "ScoutList" }
        : {}),
    };
    if (apiKey) headers.Authorization = `Bearer ${apiKey}`;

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
    });
    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      throw new Error(`${providerMeta.name} HTTP ${res.status}: ${errText.slice(0, 200)}`);
    }
    const json = await res.json();
    rawText = String(json.choices?.[0]?.message?.content || "");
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

  return {
    query: params.query,
    summary: String(parsed.summary || "").slice(0, 500),
    candidates: [...aiCandidates, ...ghRepos],
    groundingSources,
  };
}

function readMeta(html: string, key: string): string {
  const patterns = [
    new RegExp(`<meta[^>]+property=["']${key}["'][^>]+content=["']([^"']+)["']`, "i"),
    new RegExp(`<meta[^>]+content=["']([^"']+)["'][^>]+property=["']${key}["']`, "i"),
    new RegExp(`<meta[^>]+name=["']${key}["'][^>]+content=["']([^"']+)["']`, "i"),
    new RegExp(`<meta[^>]+content=["']([^"']+)["'][^>]+name=["']${key}["']`, "i"),
  ];
  for (const re of patterns) {
    const m = re.exec(html);
    if (m?.[1]) return m[1].trim();
  }
  return "";
}

export async function extractUrlOnDevice(rawUrl: string) {
  const parsedUrl = new URL(rawUrl);
  if (parsedUrl.protocol !== "https:" && parsedUrl.protocol !== "http:") {
    throw new Error("Only http/https URLs are supported.");
  }

  try {
    const res = await fetch(parsedUrl.toString(), {
      headers: { Accept: "text/html,application/xhtml+xml" },
    });
    if (!res.ok) {
      return { title: parsedUrl.hostname, description: "", priceEstimate: "", url: parsedUrl.toString() };
    }
    const html = (await res.text()).slice(0, 250_000);
    const titleTag = /<title[^>]*>([^<]+)<\/title>/i.exec(html)?.[1]?.trim() || "";
    const title = (readMeta(html, "og:title") || readMeta(html, "twitter:title") || titleTag || parsedUrl.hostname).slice(0, 160);
    const description = (readMeta(html, "og:description") || readMeta(html, "description") || "").slice(0, 1000);
    const priceAmount = readMeta(html, "product:price:amount") || readMeta(html, "og:price:amount");
    const priceCurrency = readMeta(html, "product:price:currency") || readMeta(html, "og:price:currency");
    const priceEstimate = priceAmount ? `${priceCurrency ? priceCurrency + " " : ""}${priceAmount}`.slice(0, 60) : "";

    return { title, description, priceEstimate, url: parsedUrl.toString() };
  } catch {
    return { title: parsedUrl.hostname, description: "", priceEstimate: "", url: parsedUrl.toString() };
  }
}

function toBase64Utf8(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin);
}

function fromBase64Utf8(b64: string): string {
  const bin = atob(b64.replace(/\s/g, ""));
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new TextDecoder().decode(bytes);
}

export async function githubBrowseOnDevice(params: {
  action: "list-repos" | "tree" | "file" | "save";
  githubToken?: string;
  repo?: string;
  branch?: string;
  path?: string;
  content?: string;
  sha?: string;
}) {
  const token = (params.githubToken || "").trim();
  const headers: Record<string, string> = {
    Accept: "application/vnd.github+json",
  };
  if (token) headers.Authorization = `Bearer ${token}`;

  if (params.action === "list-repos") {
    if (!token) throw new Error("Add a GitHub Personal Access Token in Settings to list your private repos.");
    const res = await fetch(
      "https://api.github.com/user/repos?sort=updated&per_page=40&affiliation=owner,collaborator",
      { headers }
    );
    const data = await res.json();
    if (!res.ok) throw new Error(data.message || "Failed to list repos.");
    return {
      repos: (Array.isArray(data) ? data : []).map((r: Record<string, unknown>) => ({
        fullName: String(r.full_name || ""),
        private: Boolean(r.private),
        defaultBranch: String(r.default_branch || "main"),
        description: String(r.description || ""),
      })),
    };
  }

  const repo = (params.repo || "").trim();
  if (!/^[a-zA-Z0-9._-]+\/[a-zA-Z0-9._-]+$/.test(repo)) {
    throw new Error("Repository must be in 'owner/repo' format.");
  }
  const branch = (params.branch || "").trim();
  const path = (params.path || "").trim().replace(/^\/+/, "");

  if (params.action === "save") {
    if (!token) throw new Error("GitHub token required to save changes.");
    if (!path) throw new Error("File path is required.");
    const url = `https://api.github.com/repos/${repo}/contents/${path.split("/").map(encodeURIComponent).join("/")}`;
    const res = await fetch(url, {
      method: "PUT",
      headers: { ...headers, "Content-Type": "application/json" },
      body: JSON.stringify({
        message: `docs: update ${path} via ScoutList`,
        content: toBase64Utf8(String(params.content || "")),
        ...(branch ? { branch } : {}),
        ...(params.sha ? { sha: params.sha } : {}),
      }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.message || "Failed to save file.");
    return { ok: true, sha: data.content?.sha || "", htmlUrl: data.content?.html_url || "" };
  }

  const encodedPath = path ? path.split("/").map(encodeURIComponent).join("/") : "";
  const refQuery = branch ? `?ref=${encodeURIComponent(branch)}` : "";
  const res = await fetch(`https://api.github.com/repos/${repo}/contents/${encodedPath}${refQuery}`, { headers });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || `GitHub returned ${res.status}`);

  if (Array.isArray(data)) {
    return {
      kind: "dir" as const,
      entries: data
        .map((item: Record<string, unknown>) => ({
          name: String(item.name || ""),
          path: String(item.path || ""),
          type: (item.type === "dir" ? "dir" : "file") as "dir" | "file",
          size: Number(item.size || 0),
        }))
        .sort((a, b) => (a.type !== b.type ? (a.type === "dir" ? -1 : 1) : a.name.localeCompare(b.name))),
    };
  }

  if (data && data.type === "file") {
    const content =
      data.encoding === "base64" && typeof data.content === "string"
        ? fromBase64Utf8(data.content)
        : String(data.content || "");
    return {
      kind: "file" as const,
      name: String(data.name || ""),
      path: String(data.path || ""),
      sha: String(data.sha || ""),
      htmlUrl: String(data.html_url || ""),
      content,
    };
  }

  throw new Error("Unsupported GitHub content type.");
}

export async function githubSyncWishlistOnDevice(params: {
  githubToken: string;
  repo: string;
  branch: string;
  path: string;
  format: "markdown" | "json";
  items: WishlistItem[];
  wishlists: Wishlist[];
}) {
  const token = params.githubToken.trim();
  const repo = params.repo.trim();
  const branch = (params.branch || "main").trim() || "main";
  const path = (params.path || "wishlist.md").trim().replace(/^\/+/, "");

  if (!token) throw new Error("GitHub Personal Access Token is required in Settings.");
  if (!/^[a-zA-Z0-9._-]+\/[a-zA-Z0-9._-]+$/.test(repo)) {
    throw new Error("Repository must be in 'owner/repo' format.");
  }

  const listNames = new Map<string, string>([["default", "General Wishlist"]]);
  for (const w of params.wishlists) listNames.set(w.id, w.name);

  let contentString = "";
  if (params.format === "json") {
    contentString = JSON.stringify({ syncedAt: new Date().toISOString(), wishlists: params.wishlists, items: params.items }, null, 2) + "\n";
  } else {
    const grouped = new Map<string, WishlistItem[]>();
    for (const item of params.items) {
      const key = listNames.get(item.wishlistId) || "General Wishlist";
      const arr = grouped.get(key) || [];
      arr.push(item);
      grouped.set(key, arr);
    }
    const lines = ["# Wishlist", "", `_Synced from ScoutList on ${new Date().toISOString()}_`, ""];
    for (const [listName, listItems] of grouped.entries()) {
      lines.push(`## ${listName}`, "");
      for (const item of listItems) {
        const checked = item.status === "purchased" ? "x" : " ";
        const price = item.priceEstimate ? ` — **${item.priceEstimate}**` : "";
        const link = item.url ? ` ([link](${item.url}))` : "";
        lines.push(`- [${checked}] **${item.title}**${price} \`[${item.status} · ${item.priority}]\`${link}`);
        if (item.description) lines.push(`  - ${item.description}`);
        if (item.notes) lines.push(`  - _Notes:_ ${item.notes}`);
      }
      lines.push("");
    }
    contentString = lines.join("\n");
  }

  const apiBase = `https://api.github.com/repos/${repo}/contents/${path.split("/").map(encodeURIComponent).join("/")}`;
  const headers = {
    Authorization: `Bearer ${token}`,
    Accept: "application/vnd.github+json",
    "Content-Type": "application/json",
  };

  let existingSha: string | undefined;
  const getRes = await fetch(`${apiBase}?ref=${encodeURIComponent(branch)}`, { headers });
  if (getRes.ok) {
    const existing = await getRes.json();
    if (existing && typeof existing.sha === "string") existingSha = existing.sha;
  }

  const putRes = await fetch(apiBase, {
    method: "PUT",
    headers,
    body: JSON.stringify({
      message: `chore: sync wishlist (${params.items.length} items) from ScoutList`,
      content: toBase64Utf8(contentString),
      branch,
      ...(existingSha ? { sha: existingSha } : {}),
    }),
  });
  const putData = await putRes.json();
  if (!putRes.ok) throw new Error(putData.message || `GitHub API error (${putRes.status})`);

  return {
    ok: true,
    htmlUrl: putData.content?.html_url || `https://github.com/${repo}/blob/${branch}/${path}`,
  };
}
