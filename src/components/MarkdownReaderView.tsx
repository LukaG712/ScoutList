"use client";

import { useEffect, useMemo, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import rehypeHighlight from "rehype-highlight";
import {
  AlertTriangle,
  BookOpen,
  Check,
  ChevronRight,
  Columns2,
  Copy,
  Eye,
  FileCode2,
  FileText,
  Folder,
  FolderOpen,
  Github,
  Info,
  Lightbulb,
  ListTree,
  Loader2,
  Maximize2,
  Minimize2,
  Plus,
  RefreshCw,
  Save,
  ShieldAlert,
  Upload,
} from "lucide-react";
import type { ScoutSettings } from "@/lib/ai-providers";
import type { NewWishlistItemInput } from "@/lib/wishlist-store";
import type { Wishlist, WishlistItem } from "@/types/wishlist";

interface MarkdownReaderViewProps {
  settings: ScoutSettings;
  wishlists: Wishlist[];
  items: WishlistItem[];
  isSignedIn: boolean;
  onRequireSignIn: () => Promise<boolean>;
  getIdToken: () => Promise<string | null>;
  onImportItem: (input: NewWishlistItemInput) => Promise<void>;
  onOpenSettings: () => void;
}

interface RepoEntry {
  name: string;
  path: string;
  type: "dir" | "file";
  size: number;
}

interface RepoMeta {
  fullName: string;
  private: boolean;
  defaultBranch: string;
  description: string;
}

const PRESET_REPOS = [
  "LukaG712/MySpace",
  "LukaG712/garage",
  "LukaG712/workbench",
  "LukaG712/orthese-encyclopedia",
  "LukaG712/ScoutList",
];

const WELCOME_MD = `---
title: ScoutList Markdown Reader
mode: Markdown-First
---

# Welcome to ScoutList Reader

> [!TIP]
> Open any \`.md\` file from your GitHub repos (**MySpace**, **garage**, **workbench**, **orthese-encyclopedia**, **ScoutList**), load a local \`.md\` file, or view your live **Wishlist as Markdown**.

## What makes this reader great

- **GFM Tables & Checklists:** Full GitHub-Flavored Markdown support.
- **GitHub Alerts:** Styled \`[!NOTE]\`, \`[!TIP]\`, \`[!IMPORTANT]\`, \`[!WARNING]\`, and \`[!CAUTION]\` callouts.
- **Syntax Highlighting:** Automatic code highlighting with 1-click copy.
- **Relative Link Navigation:** Clicking \`../cars/README.md\` inside a repo opens that file right here.
- **Checklist to Wishlist Import:** Extract \`- [ ]\` items from any Markdown file directly into your ScoutList wishlist.

\`\`\`ts
// Example: ScoutList parses Markdown checklists into wishlist items
const item = "- [ ] **Torque Wrench 1/2\\"** — €120 [link](https://example.com)";
\`\`\`

| Shortcut / Feature | Description |
|---|---|
| **Reader / Split / Raw** | Switch between focused reading, live split editing, or raw source |
| **Typography** | Toggle Sans, Serif, or Mono fonts, size, and reading width |
| **Outline (TOC)** | Jump to any heading in long reference docs |
`;

function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-");
}

function parseFrontmatter(md: string): { meta: Record<string, string>; body: string } {
  const match = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/.exec(md);
  if (!match) return { meta: {}, body: md };
  const meta: Record<string, string> = {};
  for (const line of match[1].split(/\r?\n/)) {
    const idx = line.indexOf(":");
    if (idx > 0) {
      const k = line.slice(0, idx).trim();
      const v = line.slice(idx + 1).trim().replace(/^["']|["']$/g, "");
      if (k && v) meta[k] = v;
    }
  }
  return { meta, body: match[2] };
}

function resolveRelativePath(currentFilePath: string, href: string): string {
  const cleanHref = href.split("#")[0].split("?")[0];
  if (cleanHref.startsWith("/")) return cleanHref.slice(1);
  const baseParts = currentFilePath.split("/").slice(0, -1);
  for (const part of cleanHref.split("/")) {
    if (!part || part === ".") continue;
    if (part === "..") baseParts.pop();
    else baseParts.push(part);
  }
  return baseParts.join("/");
}

function extractChecklistItems(md: string): { title: string; url: string; done: boolean }[] {
  const results: { title: string; url: string; done: boolean }[] = [];
  for (const line of md.split(/\r?\n/)) {
    const m = /^\s*[-*]\s+\[([ xX])\]\s+(.+)$/.exec(line);
    if (!m) continue;
    const done = m[1].toLowerCase() === "x";
    let text = m[2].trim();
    let url = "";
    const linkMatch = /\[([^\]]+)\]\((https?:\/\/[^)]+)\)/.exec(text);
    if (linkMatch) {
      url = linkMatch[2];
    }
    text = text
      .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
      .replace(/\*\*([^*]+)\*\*/g, "$1")
      .replace(/`([^`]+)`/g, "$1")
      .trim();
    if (text) {
      results.push({ title: text.slice(0, 160), url, done });
    }
  }
  return results;
}

function wishlistToMarkdown(items: WishlistItem[], wishlists: Wishlist[]): string {
  const listNames = new Map<string, string>([["default", "General Wishlist"]]);
  for (const w of wishlists) listNames.set(w.id, w.name);

  const grouped = new Map<string, WishlistItem[]>();
  for (const item of items) {
    const key = listNames.get(item.wishlistId) || "General Wishlist";
    const arr = grouped.get(key) || [];
    arr.push(item);
    grouped.set(key, arr);
  }

  const lines = ["# My ScoutList Wishlist", ""];
  for (const [name, listItems] of grouped.entries()) {
    lines.push(`## ${name}`, "");
    for (const item of listItems) {
      const checked = item.status === "purchased" ? "x" : " ";
      const price = item.priceEstimate ? ` — **${item.priceEstimate}**` : "";
      const link = item.url ? ` ([link](${item.url}))` : "";
      lines.push(`- [${checked}] **${item.title}**${price} \`${item.status} · ${item.priority}\`${link}`);
      if (item.description) lines.push(`  - ${item.description}`);
      if (item.notes) lines.push(`  - _Notes:_ ${item.notes}`);
    }
    lines.push("");
  }
  return lines.join("\n");
}

function CodeBlock({ className, children }: { className?: string; children?: React.ReactNode }) {
  const [copied, setCopied] = useState(false);
  const text = String(children || "").replace(/\n$/, "");
  const isBlock = Boolean(className?.includes("language-")) || text.includes("\n");

  if (!isBlock) {
    return (
      <code className="rounded bg-zinc-800/90 px-1.5 py-0.5 font-mono text-[0.85em] text-indigo-300">
        {children}
      </code>
    );
  }

  return (
    <div className="group relative my-4 overflow-hidden rounded-xl border border-zinc-800 bg-[#0d1117]">
      <button
        type="button"
        onClick={() => {
          navigator.clipboard?.writeText(text);
          setCopied(true);
          setTimeout(() => setCopied(false), 1500);
        }}
        className="absolute right-2.5 top-2.5 inline-flex items-center gap-1 rounded-lg border border-zinc-700/80 bg-zinc-900/90 px-2 py-1 text-[11px] text-zinc-300 opacity-80 transition hover:opacity-100"
      >
        {copied ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
        <span>{copied ? "Copied" : "Copy"}</span>
      </button>
      <pre className="overflow-x-auto p-4 text-xs leading-relaxed">
        <code className={className}>{children}</code>
      </pre>
    </div>
  );
}

export function MarkdownReaderView({
  settings,
  wishlists,
  items,
  isSignedIn,
  onRequireSignIn,
  getIdToken,
  onImportItem,
  onOpenSettings,
}: MarkdownReaderViewProps) {
  const [repo, setRepo] = useState("LukaG712/MySpace");
  const branch = "";
  const [currentDir, setCurrentDir] = useState("");
  const [entries, setEntries] = useState<RepoEntry[]>([]);
  const [userRepos, setUserRepos] = useState<RepoMeta[]>([]);
  const [activeFilePath, setActiveFilePath] = useState<string>("");
  const [activeFileSha, setActiveFileSha] = useState<string>("");
  const [markdown, setMarkdown] = useState<string>(WELCOME_MD);
  const [fileTitle, setFileTitle] = useState<string>("Welcome.md");

  const [viewMode, setViewMode] = useState<"reader" | "split" | "raw">("reader");
  const [fontStyle, setFontStyle] = useState<"sans" | "serif" | "mono">("sans");
  const [fontSize, setFontSize] = useState<"sm" | "md" | "lg">("md");
  const [wideWidth, setWideWidth] = useState(false);
  const [showSidebar, setShowSidebar] = useState(true);
  const [showToc, setShowToc] = useState(false);
  const [zenMode, setZenMode] = useState(false);

  useEffect(() => {
    if (window.innerWidth < 768) {
      setShowSidebar(false);
    }
  }, []);

  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [importing, setImporting] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const { meta, body } = useMemo(() => parseFrontmatter(markdown), [markdown]);

  const headings = useMemo(() => {
    const list: { level: number; text: string; id: string }[] = [];
    let inFence = false;
    for (const line of body.split(/\r?\n/)) {
      if (line.trim().startsWith("```")) {
        inFence = !inFence;
        continue;
      }
      if (inFence) continue;
      const m = /^(#{1,3})\s+(.+)$/.exec(line);
      if (m) {
        const text = m[2].replace(/\[([^\]]+)\]\([^)]+\)/g, "$1").trim();
        list.push({ level: m[1].length, text, id: slugify(text) });
      }
    }
    return list;
  }, [body]);

  const checklistCandidates = useMemo(() => extractChecklistItems(body), [body]);

  async function callBrowse(payload: Record<string, unknown>) {
    if (!isSignedIn) {
      const ok = await onRequireSignIn();
      if (!ok) return null;
    }
    const token = await getIdToken();
    if (!token) {
      setError("Please sign in to browse GitHub repositories.");
      return null;
    }
    const res = await fetch("/api/github/browse", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        githubToken: settings.githubToken,
        ...payload,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || "GitHub request failed.");
    }
    return data;
  }

  async function loadDirectory(targetRepo: string, dirPath: string, targetBranch = branch) {
    setError(null);
    setStatusMsg(null);
    setLoading(true);
    try {
      const data = await callBrowse({
        action: "tree",
        repo: targetRepo,
        branch: targetBranch,
        path: dirPath,
      });
      if (!data) return;
      if (data.kind === "dir") {
        setRepo(targetRepo);
        setCurrentDir(dirPath);
        setEntries(data.entries || []);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load directory.");
    } finally {
      setLoading(false);
    }
  }

  async function loadFile(targetRepo: string, filePath: string, targetBranch = branch) {
    setError(null);
    setStatusMsg(null);
    setLoading(true);
    try {
      const data = await callBrowse({
        action: "file",
        repo: targetRepo,
        branch: targetBranch,
        path: filePath,
      });
      if (!data) return;
      if (data.kind === "file") {
        setRepo(targetRepo);
        setActiveFilePath(data.path);
        setActiveFileSha(data.sha || "");
        setFileTitle(data.name || filePath);
        setMarkdown(data.content || "");
        if (window.innerWidth < 768) {
          setShowSidebar(false);
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load file.");
    } finally {
      setLoading(false);
    }
  }

  async function handleLoadMyRepos() {
    setError(null);
    setLoading(true);
    try {
      const data = await callBrowse({ action: "list-repos" });
      if (data?.repos) {
        setUserRepos(data.repos);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not list repositories.");
    } finally {
      setLoading(false);
    }
  }

  async function handleSaveToGitHub() {
    if (!activeFilePath) return;
    setError(null);
    setStatusMsg(null);
    setSaving(true);
    try {
      const data = await callBrowse({
        action: "save",
        repo,
        branch,
        path: activeFilePath,
        sha: activeFileSha,
        content: markdown,
      });
      if (data?.ok) {
        setActiveFileSha(data.sha || activeFileSha);
        setStatusMsg(`Saved ${activeFilePath} to ${repo}`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save file.");
    } finally {
      setSaving(false);
    }
  }

  async function handleImportChecklists() {
    if (checklistCandidates.length === 0) return;
    if (!isSignedIn) {
      const ok = await onRequireSignIn();
      if (!ok) return;
    }
    setImporting(true);
    setError(null);
    try {
      const toImport = checklistCandidates.filter((c) => !c.done).slice(0, 15);
      for (const c of toImport) {
        await onImportItem({
          wishlistId: "default",
          title: c.title,
          description: `Imported from ${fileTitle}`,
          priceEstimate: "",
          status: "researching",
          priority: "medium",
          url: c.url,
          notes: activeFilePath ? `Source: ${repo}/${activeFilePath}` : "",
          aiGenerated: false,
        });
      }
      setStatusMsg(`Imported ${toImport.length} open checklist items to General Wishlist.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to import items.");
    } finally {
      setImporting(false);
    }
  }

  function handleLocalFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setActiveFilePath("");
      setActiveFileSha("");
      setFileTitle(file.name);
      setMarkdown(String(reader.result || ""));
    };
    reader.readAsText(file);
  }

  const fontClass =
    fontStyle === "serif" ? "font-serif" : fontStyle === "mono" ? "font-mono" : "font-sans";
  const sizeClass =
    fontSize === "sm" ? "text-sm leading-7" : fontSize === "lg" ? "text-lg leading-9" : "text-[16px] leading-[1.8]";

  return (
    <div className={zenMode ? "fixed inset-0 z-50 overflow-y-auto bg-[#111110] px-4 py-8 sm:px-8" : "space-y-4"}>
      {zenMode && (
        <button
          type="button"
          onClick={() => setZenMode(false)}
          className="fixed right-5 top-5 z-50 inline-flex items-center gap-1.5 rounded-full border border-stone-800 bg-[#181816]/90 px-3.5 py-1.5 text-xs text-stone-300 backdrop-blur-md transition hover:border-[#7c9a82] hover:text-stone-100"
        >
          <Minimize2 className="h-3.5 w-3.5" />
          <span>Exit Focus</span>
        </button>
      )}

      {/* Top Toolbar */}
      {!zenMode && (
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-stone-800/60 bg-[#181816]/80 p-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowSidebar((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition ${
              showSidebar
                ? "border-[#7c9a82]/60 bg-[#5d7a64]/20 text-[#b7d1bc]"
                : "border-stone-800 bg-[#121210] text-stone-300"
            }`}
          >
            <FolderOpen className="h-3.5 w-3.5" />
            <span>Files</span>
          </button>

          <div className="flex items-center rounded-xl border border-stone-800 bg-[#121210] p-0.5">
            {(
              [
                ["reader", "Reader", Eye],
                ["split", "Split", Columns2],
                ["raw", "Raw", FileCode2],
              ] as const
            ).map(([mode, label, Icon]) => (
              <button
                key={mode}
                type="button"
                onClick={() => setViewMode(mode)}
                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                  viewMode === mode
                    ? "bg-[#5d7a64] text-stone-50"
                    : "text-stone-400 hover:text-stone-100"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">{label}</span>
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setShowToc((v) => !v)}
            className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-1.5 text-xs transition ${
              showToc
                ? "border-[#7c9a82]/60 bg-[#5d7a64]/20 text-[#b7d1bc]"
                : "border-stone-800 bg-[#121210] text-stone-300 hover:border-stone-700"
            }`}
            title="Table of Contents"
          >
            <ListTree className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Outline ({headings.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setZenMode(true)}
            className="inline-flex items-center gap-1 rounded-xl border border-stone-800 bg-[#121210] px-2.5 py-1.5 text-xs text-stone-300 transition hover:border-[#7c9a82]/60 hover:text-stone-100"
            title="Distraction-free Zen Focus mode"
          >
            <Maximize2 className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Focus</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {/* Typography Controls */}
          <select
            value={fontStyle}
            onChange={(e) => setFontStyle(e.target.value as "sans" | "serif" | "mono")}
            aria-label="Font family"
            className="rounded-lg border border-zinc-800 bg-zinc-950 px-2 py-1 text-xs text-zinc-300"
          >
            <option value="sans">Sans</option>
            <option value="serif">Serif</option>
            <option value="mono">Mono</option>
          </select>
          <select
            value={fontSize}
            onChange={(e) => setFontSize(e.target.value as "sm" | "md" | "lg")}
            aria-label="Font size"
            className="rounded-lg border border-zinc-800 bg-zinc-950 px-2 py-1 text-xs text-zinc-300"
          >
            <option value="sm">S</option>
            <option value="md">M</option>
            <option value="lg">L</option>
          </select>
          <button
            type="button"
            onClick={() => setWideWidth((v) => !v)}
            className="hidden rounded-lg border border-zinc-800 bg-zinc-950 px-2 py-1 text-xs text-zinc-300 hover:border-zinc-700 md:inline-block"
          >
            {wideWidth ? "Wide" : "Focused"}
          </button>

          {checklistCandidates.some((c) => !c.done) && (
            <button
              type="button"
              disabled={importing}
              onClick={handleImportChecklists}
              className="inline-flex items-center gap-1 rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-1.5 text-xs font-medium text-emerald-300 hover:bg-emerald-500/25 disabled:opacity-50"
            >
              {importing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />}
              <span>Import {checklistCandidates.filter((c) => !c.done).length} items</span>
            </button>
          )}

          {activeFilePath && settings.githubToken && (
            <button
              type="button"
              disabled={saving}
              onClick={handleSaveToGitHub}
              className="inline-flex items-center gap-1 rounded-xl bg-[#5d7a64] px-3 py-1.5 text-xs font-medium text-stone-50 hover:bg-[#6b8b73] disabled:opacity-50"
            >
              {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
              <span>Save</span>
            </button>
          )}
        </div>
      </div>
      )}

      {error && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-500/40 bg-rose-950/40 px-4 py-2.5 text-xs text-rose-200"
        >
          <span>{error}</span>
          <button
            type="button"
            onClick={onOpenSettings}
            className="rounded-lg border border-rose-400/40 px-2.5 py-1 font-medium hover:bg-rose-900/40"
          >
            Settings
          </button>
        </div>
      )}

      {statusMsg && (
        <div
          role="status"
          className="rounded-xl border border-emerald-500/40 bg-emerald-950/30 px-4 py-2.5 text-xs text-emerald-200"
        >
          {statusMsg}
        </div>
      )}

      <div className="flex flex-col gap-4 md:flex-row">
        {/* Sidebar: Repo & File Browser */}
        {!zenMode && showSidebar && (
          <aside className="w-full shrink-0 space-y-3 rounded-2xl border border-zinc-800 bg-zinc-900/60 p-3.5 md:w-72">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-zinc-400">
                <Github className="h-3.5 w-3.5" />
                <span>Markdown Sources</span>
              </span>
              <button
                type="button"
                onClick={handleLoadMyRepos}
                className="text-[11px] text-indigo-400 hover:text-indigo-300"
              >
                My Repos
              </button>
            </div>

            <div className="flex flex-wrap gap-1.5">
              <label className="inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-zinc-700 bg-zinc-950 px-2.5 py-1.5 text-xs text-zinc-200 hover:border-zinc-600">
                <Upload className="h-3.5 w-3.5" />
                <span>Local .md</span>
                <input
                  type="file"
                  accept=".md,.markdown,.txt"
                  onChange={handleLocalFile}
                  className="hidden"
                />
              </label>
              <button
                type="button"
                onClick={() => {
                  setActiveFilePath("");
                  setActiveFileSha("");
                  setFileTitle("My-Wishlist.md");
                  setMarkdown(wishlistToMarkdown(items, wishlists));
                }}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-zinc-700 bg-zinc-950 px-2.5 py-1.5 text-xs text-zinc-200 hover:border-zinc-600"
              >
                <BookOpen className="h-3.5 w-3.5 text-indigo-400" />
                <span>My Wishlist</span>
              </button>
            </div>

            {/* Quick Repo Chips */}
            <div className="flex flex-wrap gap-1">
              {PRESET_REPOS.map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => loadDirectory(r, "", "")}
                  className={`rounded-full px-2.5 py-1 text-[11px] transition ${
                    repo === r && entries.length > 0
                      ? "bg-indigo-600 text-white"
                      : "border border-zinc-800 bg-zinc-950 text-zinc-300 hover:border-zinc-700"
                  }`}
                >
                  {r.split("/")[1]}
                </button>
              ))}
            </div>

            {userRepos.length > 0 && (
              <select
                value={repo}
                onChange={(e) => loadDirectory(e.target.value, "", "")}
                className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-2.5 py-1.5 text-xs text-zinc-200"
              >
                {userRepos.map((r) => (
                  <option key={r.fullName} value={r.fullName}>
                    {r.fullName} {r.private ? "(private)" : ""}
                  </option>
                ))}
              </select>
            )}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                loadDirectory(repo, currentDir, branch);
              }}
              className="flex gap-1.5"
            >
              <input
                type="text"
                value={repo}
                onChange={(e) => setRepo(e.target.value)}
                placeholder="owner/repo"
                className="min-w-0 flex-1 rounded-xl border border-zinc-800 bg-zinc-950 px-2.5 py-1.5 text-xs text-zinc-100 focus:border-indigo-500 focus:outline-none"
              />
              <button
                type="submit"
                disabled={loading}
                className="rounded-xl border border-zinc-700 bg-zinc-800 px-2.5 py-1.5 text-xs text-zinc-200 hover:bg-zinc-700"
                title="Browse repo"
              >
                {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
              </button>
            </form>

            {/* Breadcrumbs */}
            {entries.length > 0 && (
              <div className="flex flex-wrap items-center gap-1 text-[11px] text-zinc-400">
                <button
                  type="button"
                  onClick={() => loadDirectory(repo, "")}
                  className="hover:text-zinc-200"
                >
                  root
                </button>
                {currentDir
                  .split("/")
                  .filter(Boolean)
                  .map((seg, i, arr) => {
                    const target = arr.slice(0, i + 1).join("/");
                    return (
                      <span key={target} className="inline-flex items-center gap-1">
                        <ChevronRight className="h-3 w-3" />
                        <button
                          type="button"
                          onClick={() => loadDirectory(repo, target)}
                          className="hover:text-zinc-200"
                        >
                          {seg}
                        </button>
                      </span>
                    );
                  })}
              </div>
            )}

            {/* Directory Entries */}
            <div className="max-h-80 space-y-0.5 overflow-y-auto pr-1">
              {entries.map((entry) => {
                const isMd = /\.(md|mdx|markdown)$/i.test(entry.name);
                const isActive = activeFilePath === entry.path;
                return (
                  <button
                    key={entry.path}
                    type="button"
                    onClick={() =>
                      entry.type === "dir"
                        ? loadDirectory(repo, entry.path)
                        : loadFile(repo, entry.path)
                    }
                    className={`flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs transition ${
                      isActive
                        ? "bg-indigo-600/25 text-indigo-200"
                        : isMd || entry.type === "dir"
                        ? "text-zinc-200 hover:bg-zinc-800/70"
                        : "text-zinc-500 hover:bg-zinc-800/40"
                    }`}
                  >
                    {entry.type === "dir" ? (
                      <Folder className="h-3.5 w-3.5 shrink-0 text-amber-400" />
                    ) : (
                      <FileText
                        className={`h-3.5 w-3.5 shrink-0 ${
                          isMd ? "text-indigo-400" : "text-zinc-600"
                        }`}
                      />
                    )}
                    <span className="truncate">{entry.name}</span>
                  </button>
                );
              })}
            </div>
          </aside>
        )}

        {/* Main Reader / Editor Surface */}
        <div className="min-w-0 flex-1 space-y-4">
          {!zenMode && showToc && headings.length > 0 && (
            <div className="rounded-2xl border border-stone-800/60 bg-[#181816]/70 p-4">
              <div className="mb-2 text-xs font-medium uppercase tracking-wider text-stone-400">
                Table of Contents
              </div>
              <ul className="space-y-1 text-xs">
                {headings.map((h, i) => (
                  <li key={i} style={{ paddingLeft: `${(h.level - 1) * 14}px` }}>
                    <a
                      href={`#${h.id}`}
                      className="text-stone-300 transition hover:text-[#9bb8a1]"
                    >
                      {h.text}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div
            className={`grid gap-4 ${
              viewMode === "split" ? "lg:grid-cols-2" : "grid-cols-1"
            }`}
          >
            {(viewMode === "raw" || viewMode === "split") && (
              <div className="flex flex-col overflow-hidden rounded-3xl border border-stone-800/60 bg-[#141412]">
                <div className="border-b border-stone-800/60 px-4 py-2.5 text-xs font-medium text-stone-400">
                  {fileTitle} — Markdown Source
                </div>
                <textarea
                  value={markdown}
                  onChange={(e) => setMarkdown(e.target.value)}
                  spellCheck={false}
                  className="min-h-[38vh] w-full flex-1 resize-none bg-transparent p-4 font-mono text-xs leading-6 text-stone-200 focus:outline-none lg:min-h-[65vh]"
                />
              </div>
            )}

            {(viewMode === "reader" || viewMode === "split") && (
              <article
                className={
                  zenMode
                    ? "mx-auto w-full max-w-3xl py-4"
                    : "rounded-3xl border border-stone-800/50 bg-[#181816]/60 p-5 sm:p-9"
                }
              >
                <div className="mb-5 flex flex-wrap items-center justify-between gap-2 border-b border-stone-800/50 pb-3.5 text-xs text-stone-400">
                  <span className="break-all font-medium text-zinc-200">
                    {activeFilePath ? `${repo}/${activeFilePath}` : fileTitle}
                  </span>
                  {Object.keys(meta).length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {Object.entries(meta).map(([k, v]) => (
                        <span
                          key={k}
                          className="rounded-full border border-zinc-700 bg-zinc-950 px-2.5 py-0.5 text-[11px] text-zinc-300"
                        >
                          <span className="text-zinc-500">{k}:</span> {v}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div
                  className={`${fontClass} ${sizeClass} ${
                    wideWidth || viewMode === "split" ? "max-w-none" : "mx-auto max-w-[68ch]"
                  } break-words text-zinc-200`}
                >
                  <ReactMarkdown
                    remarkPlugins={[remarkGfm]}
                    rehypePlugins={[rehypeHighlight]}
                    components={{
                      h1: ({ children }) => {
                        const id = slugify(String(children));
                        return (
                          <h1 id={id} className="mb-4 mt-6 text-2xl font-bold tracking-tight text-zinc-50 first:mt-0 sm:text-3xl">
                            {children}
                          </h1>
                        );
                      },
                      h2: ({ children }) => {
                        const id = slugify(String(children));
                        return (
                          <h2 id={id} className="mb-3 mt-7 border-b border-zinc-800 pb-1.5 text-xl font-semibold text-zinc-100">
                            {children}
                          </h2>
                        );
                      },
                      h3: ({ children }) => {
                        const id = slugify(String(children));
                        return (
                          <h3 id={id} className="mb-2 mt-5 text-lg font-semibold text-zinc-100">
                            {children}
                          </h3>
                        );
                      },
                      p: ({ children }) => <p className="my-3 text-zinc-300">{children}</p>,
                      ul: ({ children }) => <ul className="my-3 list-disc space-y-1.5 pl-5 text-zinc-300">{children}</ul>,
                      ol: ({ children }) => <ol className="my-3 list-decimal space-y-1.5 pl-5 text-zinc-300">{children}</ol>,
                      li: ({ children }) => <li className="leading-relaxed">{children}</li>,
                      hr: () => <hr className="my-6 border-zinc-800" />,
                      code: CodeBlock,
                      table: ({ children }) => (
                        <div className="my-4 overflow-x-auto rounded-xl border border-zinc-800">
                          <table className="w-full border-collapse text-left text-xs">{children}</table>
                        </div>
                      ),
                      thead: ({ children }) => <thead className="bg-zinc-900/90 text-zinc-200">{children}</thead>,
                      th: ({ children }) => <th className="border-b border-zinc-800 px-3 py-2 font-semibold">{children}</th>,
                      td: ({ children }) => <td className="border-b border-zinc-800/60 px-3 py-2 text-zinc-300">{children}</td>,
                      blockquote: ({ children }) => {
                        const raw = String(
                          Array.isArray(children)
                            ? children.map((c) => (typeof c === "object" && c && "props" in c ? String((c as { props?: { children?: unknown } }).props?.children || "") : String(c))).join(" ")
                            : children
                        );
                        const alertMatch = /^\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\]/i.exec(raw.trim());
                        if (alertMatch) {
                          const kind = alertMatch[1].toUpperCase();
                          const styles: Record<string, { border: string; icon: React.ReactNode; label: string }> = {
                            NOTE: { border: "border-sky-500/40 bg-sky-950/30 text-sky-200", icon: <Info className="h-4 w-4 text-sky-400" />, label: "Note" },
                            TIP: { border: "border-emerald-500/40 bg-emerald-950/30 text-emerald-200", icon: <Lightbulb className="h-4 w-4 text-emerald-400" />, label: "Tip" },
                            IMPORTANT: { border: "border-indigo-500/40 bg-indigo-950/30 text-indigo-200", icon: <ShieldAlert className="h-4 w-4 text-indigo-400" />, label: "Important" },
                            WARNING: { border: "border-amber-500/40 bg-amber-950/30 text-amber-200", icon: <AlertTriangle className="h-4 w-4 text-amber-400" />, label: "Warning" },
                            CAUTION: { border: "border-rose-500/40 bg-rose-950/30 text-rose-200", icon: <AlertTriangle className="h-4 w-4 text-rose-400" />, label: "Caution" },
                          };
                          const cfg = styles[kind] || styles.NOTE;
                          return (
                            <div className={`my-4 rounded-xl border p-3.5 text-sm ${cfg.border}`}>
                              <div className="mb-1 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider">
                                {cfg.icon}
                                <span>{cfg.label}</span>
                              </div>
                              <div>{children}</div>
                            </div>
                          );
                        }
                        return (
                          <blockquote className="my-4 border-l-2 border-indigo-500/60 pl-4 italic text-zinc-400">
                            {children}
                          </blockquote>
                        );
                      },
                      a: ({ href, children }) => {
                        const target = href || "";
                        const isRelativeMd =
                          activeFilePath &&
                          !target.startsWith("http") &&
                          !target.startsWith("#") &&
                          /\.(md|mdx|markdown)(#.*)?$/i.test(target);
                        if (isRelativeMd) {
                          return (
                            <button
                              type="button"
                              onClick={() => loadFile(repo, resolveRelativePath(activeFilePath, target))}
                              className="font-medium text-indigo-400 underline decoration-indigo-500/40 hover:text-indigo-300"
                            >
                              {children}
                            </button>
                          );
                        }
                        return (
                          <a
                            href={target}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="font-medium text-indigo-400 underline decoration-indigo-500/40 hover:text-indigo-300"
                          >
                            {children}
                          </a>
                        );
                      },
                    }}
                  >
                    {body}
                  </ReactMarkdown>
                </div>
              </article>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
