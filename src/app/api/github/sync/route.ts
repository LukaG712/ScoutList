import { NextRequest, NextResponse } from "next/server";
import { verifyBearerToken } from "@/lib/firebase-admin";
import type { Wishlist, WishlistItem } from "@/types/wishlist";

function formatMarkdown(items: WishlistItem[], wishlists: Wishlist[]): string {
  const listNames = new Map<string, string>();
  listNames.set("default", "General Wishlist");
  for (const w of wishlists) {
    listNames.set(w.id, w.name);
  }

  const grouped = new Map<string, WishlistItem[]>();
  for (const item of items) {
    const key = listNames.get(item.wishlistId) || "General Wishlist";
    const arr = grouped.get(key) || [];
    arr.push(item);
    grouped.set(key, arr);
  }

  const lines: string[] = [
    "# Wishlist",
    "",
    `_Synced from ScoutList on ${new Date().toISOString()}_`,
    "",
  ];

  for (const [listName, listItems] of grouped.entries()) {
    lines.push(`## ${listName}`, "");
    for (const item of listItems) {
      const checked = item.status === "purchased" ? "x" : " ";
      const price = item.priceEstimate ? ` — **${item.priceEstimate}**` : "";
      const link = item.url ? ` ([link](${item.url}))` : "";
      lines.push(`- [${checked}] **${item.title}**${price} \`[${item.status} · ${item.priority}]\`${link}`);
      if (item.description) {
        lines.push(`  - ${item.description}`);
      }
      if (item.notes) {
        lines.push(`  - _Notes:_ ${item.notes}`);
      }
    }
    lines.push("");
  }

  return lines.join("\n");
}

export async function POST(req: NextRequest) {
  try {
    await verifyBearerToken(req.headers.get("authorization"));
  } catch {
    return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  }

  let body: {
    githubToken?: string;
    repo?: string;
    branch?: string;
    path?: string;
    format?: "markdown" | "json";
    items?: WishlistItem[];
    wishlists?: Wishlist[];
  };

  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON request body." }, { status: 400 });
  }

  const token = (body.githubToken || "").trim();
  const repo = (body.repo || "").trim();
  const branch = (body.branch || "main").trim() || "main";
  const path = (body.path || "wishlist.md").trim().replace(/^\/+/, "");
  const format = body.format === "json" ? "json" : "markdown";

  if (!token) {
    return NextResponse.json({ error: "GitHub Personal Access Token is required in Settings." }, { status: 400 });
  }
  if (!/^[a-zA-Z0-9._-]+\/[a-zA-Z0-9._-]+$/.test(repo)) {
    return NextResponse.json({ error: "Repository must be in 'owner/repo' format." }, { status: 400 });
  }
  if (!path || path.includes("..")) {
    return NextResponse.json({ error: "Invalid target file path." }, { status: 400 });
  }

  const items = Array.isArray(body.items) ? body.items : [];
  const wishlists = Array.isArray(body.wishlists) ? body.wishlists : [];

  const contentString =
    format === "json"
      ? JSON.stringify({ syncedAt: new Date().toISOString(), wishlists, items }, null, 2) + "\n"
      : formatMarkdown(items, wishlists);

  const encodedContent = Buffer.from(contentString, "utf8").toString("base64");
  const apiBase = `https://api.github.com/repos/${repo}/contents/${path
    .split("/")
    .map(encodeURIComponent)
    .join("/")}`;

  const headers = {
    Authorization: `Bearer ${token}`,
    Accept: "application/vnd.github+json",
    "User-Agent": "ScoutList-Wishlist/1.0",
    "Content-Type": "application/json",
  };

  try {
    let existingSha: string | undefined;
    const getRes = await fetch(`${apiBase}?ref=${encodeURIComponent(branch)}`, {
      headers,
      signal: AbortSignal.timeout(8000),
    });
    if (getRes.ok) {
      const existing = await getRes.json();
      if (existing && typeof existing.sha === "string") {
        existingSha = existing.sha;
      }
    }

    const putRes = await fetch(apiBase, {
      method: "PUT",
      headers,
      body: JSON.stringify({
        message: `chore: sync wishlist (${items.length} items) from ScoutList`,
        content: encodedContent,
        branch,
        ...(existingSha ? { sha: existingSha } : {}),
      }),
      signal: AbortSignal.timeout(10000),
    });

    const putData = await putRes.json();
    if (!putRes.ok) {
      return NextResponse.json(
        { error: putData.message || `GitHub API error (${putRes.status})` },
        { status: putRes.status }
      );
    }

    return NextResponse.json({
      ok: true,
      htmlUrl: putData.content?.html_url || `https://github.com/${repo}/blob/${branch}/${path}`,
      commitSha: putData.commit?.sha || "",
    });
  } catch (err) {
    console.error("GitHub sync error:", err);
    return NextResponse.json({ error: "Failed to sync wishlist to GitHub." }, { status: 500 });
  }
}
