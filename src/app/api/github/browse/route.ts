import { NextRequest, NextResponse } from "next/server";
import { verifyBearerToken } from "@/lib/firebase-admin";

export async function POST(req: NextRequest) {
  try {
    await verifyBearerToken(req.headers.get("authorization"));
  } catch {
    return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  }

  let body: {
    action?: "list-repos" | "tree" | "file" | "save";
    githubToken?: string;
    repo?: string;
    branch?: string;
    path?: string;
    content?: string;
    sha?: string;
    message?: string;
  };

  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON request body." }, { status: 400 });
  }

  const action = body.action || "tree";
  const token = (body.githubToken || "").trim();
  const headers: Record<string, string> = {
    Accept: "application/vnd.github+json",
    "User-Agent": "ScoutList/1.0",
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  if (action === "list-repos") {
    if (!token) {
      return NextResponse.json(
        { error: "Add a GitHub Personal Access Token in Settings to list your private repos." },
        { status: 400 }
      );
    }
    try {
      const res = await fetch(
        "https://api.github.com/user/repos?sort=updated&per_page=40&affiliation=owner,collaborator",
        { headers, signal: AbortSignal.timeout(8000) }
      );
      const data = await res.json();
      if (!res.ok) {
        return NextResponse.json({ error: data.message || "Failed to list repos." }, { status: res.status });
      }
      const repos = (Array.isArray(data) ? data : []).map((r: Record<string, unknown>) => ({
        fullName: String(r.full_name || ""),
        private: Boolean(r.private),
        defaultBranch: String(r.default_branch || "main"),
        description: String(r.description || ""),
      }));
      return NextResponse.json({ repos });
    } catch {
      return NextResponse.json({ error: "Failed to fetch GitHub repositories." }, { status: 500 });
    }
  }

  const repo = (body.repo || "").trim();
  if (!/^[a-zA-Z0-9._-]+\/[a-zA-Z0-9._-]+$/.test(repo)) {
    return NextResponse.json({ error: "Repository must be in 'owner/repo' format." }, { status: 400 });
  }

  const branch = (body.branch || "").trim();
  const path = (body.path || "").trim().replace(/^\/+/, "");
  if (path.includes("..")) {
    return NextResponse.json({ error: "Invalid path." }, { status: 400 });
  }

  if (action === "save") {
    if (!token) {
      return NextResponse.json({ error: "GitHub token required to save changes." }, { status: 400 });
    }
    if (!path) {
      return NextResponse.json({ error: "File path is required." }, { status: 400 });
    }
    const encoded = Buffer.from(String(body.content || ""), "utf8").toString("base64");
    const url = `https://api.github.com/repos/${repo}/contents/${path
      .split("/")
      .map(encodeURIComponent)
      .join("/")}`;
    try {
      const res = await fetch(url, {
        method: "PUT",
        headers: { ...headers, "Content-Type": "application/json" },
        body: JSON.stringify({
          message: (body.message || `docs: update ${path} via ScoutList`).slice(0, 140),
          content: encoded,
          ...(branch ? { branch } : {}),
          ...(body.sha ? { sha: body.sha } : {}),
        }),
        signal: AbortSignal.timeout(10000),
      });
      const data = await res.json();
      if (!res.ok) {
        return NextResponse.json({ error: data.message || "Failed to save file." }, { status: res.status });
      }
      return NextResponse.json({
        ok: true,
        sha: data.content?.sha || "",
        htmlUrl: data.content?.html_url || "",
      });
    } catch {
      return NextResponse.json({ error: "Failed to save file to GitHub." }, { status: 500 });
    }
  }

  const encodedPath = path ? path.split("/").map(encodeURIComponent).join("/") : "";
  const refQuery = branch ? `?ref=${encodeURIComponent(branch)}` : "";
  const url = `https://api.github.com/repos/${repo}/contents/${encodedPath}${refQuery}`;

  try {
    const res = await fetch(url, { headers, signal: AbortSignal.timeout(8000) });
    const data = await res.json();
    if (!res.ok) {
      return NextResponse.json(
        { error: data.message || `GitHub returned ${res.status}` },
        { status: res.status }
      );
    }

    if (Array.isArray(data)) {
      const entries = data
        .map((item: Record<string, unknown>) => ({
          name: String(item.name || ""),
          path: String(item.path || ""),
          type: item.type === "dir" ? "dir" : "file",
          size: Number(item.size || 0),
        }))
        .sort((a, b) => {
          if (a.type !== b.type) return a.type === "dir" ? -1 : 1;
          return a.name.localeCompare(b.name);
        });
      return NextResponse.json({ kind: "dir", entries });
    }

    if (data && data.type === "file") {
      const content =
        data.encoding === "base64" && typeof data.content === "string"
          ? Buffer.from(data.content, "base64").toString("utf8")
          : String(data.content || "");
      return NextResponse.json({
        kind: "file",
        name: String(data.name || ""),
        path: String(data.path || ""),
        sha: String(data.sha || ""),
        htmlUrl: String(data.html_url || ""),
        content,
      });
    }

    return NextResponse.json({ error: "Unsupported GitHub content type." }, { status: 400 });
  } catch {
    return NextResponse.json({ error: "Failed to load from GitHub." }, { status: 500 });
  }
}
