"use client";

import { useMemo, useState } from "react";
import {
  ExternalLink,
  FolderPlus,
  Github,
  Loader2,
  Search,
  Sparkles,
  Trash2,
} from "lucide-react";
import type { ScoutSettings } from "@/lib/ai-providers";
import type { ItemPriority, ItemStatus, Wishlist, WishlistItem } from "@/types/wishlist";

interface WishlistsViewProps {
  wishlists: Wishlist[];
  items: WishlistItem[];
  settings: ScoutSettings;
  isSignedIn: boolean;
  onSignIn: () => void;
  getIdToken: () => Promise<string | null>;
  onCreateList: (name: string) => Promise<void>;
  onUpdateItem: (
    itemId: string,
    updates: Partial<Pick<WishlistItem, "status" | "priority" | "notes" | "wishlistId">>
  ) => Promise<void>;
  onDeleteItem: (itemId: string) => Promise<void>;
  onOpenDiscover: () => void;
  onOpenSettings: () => void;
}

const STATUS_LABELS: Record<ItemStatus, string> = {
  researching: "Researching",
  shortlisted: "Shortlisted",
  decided: "Decided",
  purchased: "Purchased",
};

const PRIORITY_BADGE: Record<ItemPriority, string> = {
  high: "bg-rose-500/15 text-rose-300 border-rose-500/30",
  medium: "bg-amber-500/15 text-amber-300 border-amber-500/30",
  low: "bg-zinc-800 text-zinc-300 border-zinc-700",
};

export function WishlistsView({
  wishlists,
  items,
  settings,
  isSignedIn,
  onSignIn,
  getIdToken,
  onCreateList,
  onUpdateItem,
  onDeleteItem,
  onOpenDiscover,
  onOpenSettings,
}: WishlistsViewProps) {
  const [activeListId, setActiveListId] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [search, setSearch] = useState("");
  const [newListName, setNewListName] = useState("");
  const [showNewList, setShowNewList] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [syncStatus, setSyncStatus] = useState<{ ok: boolean; msg: string; url?: string } | null>(null);

  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      if (activeListId !== "all" && item.wishlistId !== activeListId) return false;
      if (statusFilter !== "all" && item.status !== statusFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        const hay = `${item.title} ${item.description} ${item.notes}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [items, activeListId, statusFilter, search]);

  async function handleCreateList(e: React.FormEvent) {
    e.preventDefault();
    if (!newListName.trim()) return;
    await onCreateList(newListName.trim());
    setNewListName("");
    setShowNewList(false);
  }

  async function handleGitHubSync(format: "markdown" | "json") {
    setSyncStatus(null);
    if (!settings.githubToken || !settings.githubRepo) {
      onOpenSettings();
      return;
    }
    const token = await getIdToken();
    if (!token) return;

    setSyncing(true);
    try {
      const targetPath =
        format === "json" && settings.githubPath.endsWith(".md")
          ? settings.githubPath.replace(/\.md$/i, ".json")
          : settings.githubPath || (format === "json" ? "wishlist.json" : "wishlist.md");

      const res = await fetch("/api/github/sync", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          githubToken: settings.githubToken,
          repo: settings.githubRepo,
          branch: settings.githubBranch || "main",
          path: targetPath,
          format,
          items,
          wishlists,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setSyncStatus({ ok: false, msg: data.error || "Sync failed." });
        return;
      }
      setSyncStatus({
        ok: true,
        msg: `Synced ${items.length} items to ${settings.githubRepo}`,
        url: data.htmlUrl,
      });
    } catch {
      setSyncStatus({ ok: false, msg: "Network error while syncing to GitHub." });
    } finally {
      setSyncing(false);
    }
  }

  if (!isSignedIn) {
    return (
      <div className="rounded-3xl border border-stone-800/60 bg-[#181816]/70 p-8 text-center">
        <h2 className="text-lg font-medium text-stone-100">Your synced wishlists</h2>
        <p className="mx-auto mt-2 max-w-md text-sm text-stone-400">
          Sign in to save items from AI search or links and keep your wishlists synced across your phone and desktop.
        </p>
        <button
          type="button"
          onClick={onSignIn}
          className="mt-5 inline-flex items-center gap-2 rounded-2xl bg-[#5d7a64] px-5 py-2.5 text-sm font-medium text-stone-50 transition hover:bg-[#6b8b73]"
        >
          Sign in to continue
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveListId("all")}
            className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
              activeListId === "all"
                ? "bg-[#5d7a64] text-stone-50"
                : "border border-stone-800 bg-[#181816] text-stone-300 hover:border-stone-700"
            }`}
          >
            All ({items.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveListId("default")}
            className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
              activeListId === "default"
                ? "bg-[#5d7a64] text-stone-50"
                : "border border-stone-800 bg-[#181816] text-stone-300 hover:border-stone-700"
            }`}
          >
            General
          </button>
          {wishlists.map((list) => (
            <button
              key={list.id}
              type="button"
              onClick={() => setActiveListId(list.id)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
                activeListId === list.id
                  ? "bg-[#5d7a64] text-stone-50"
                  : "border border-stone-800 bg-[#181816] text-stone-300 hover:border-stone-700"
              }`}
            >
              {list.name}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setShowNewList((v) => !v)}
            className="inline-flex items-center gap-1 rounded-full border border-dashed border-stone-700 px-3 py-1.5 text-xs text-stone-400 transition hover:border-stone-500 hover:text-stone-200"
          >
            <FolderPlus className="h-3.5 w-3.5" />
            <span>New List</span>
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={syncing}
            onClick={() => handleGitHubSync("markdown")}
            className="inline-flex items-center gap-1.5 rounded-2xl border border-stone-800 bg-[#181816] px-3.5 py-1.5 text-xs font-medium text-stone-200 transition hover:bg-stone-800/70 disabled:opacity-50"
          >
            {syncing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Github className="h-3.5 w-3.5" />}
            <span>Sync MD to GitHub</span>
          </button>
          <button
            type="button"
            disabled={syncing}
            onClick={() => handleGitHubSync("json")}
            className="rounded-2xl border border-stone-800 bg-[#121210] px-3 py-1.5 text-xs text-stone-300 transition hover:bg-stone-800/70 disabled:opacity-50"
          >
            JSON
          </button>
        </div>
      </div>

      {syncStatus && (
        <div
          role="status"
          className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3.5 py-2 text-xs ${
            syncStatus.ok
              ? "border-emerald-500/40 bg-emerald-950/30 text-emerald-200"
              : "border-rose-500/40 bg-rose-950/30 text-rose-200"
          }`}
        >
          <span>{syncStatus.msg}</span>
          {syncStatus.url && (
            <a
              href={syncStatus.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-semibold underline"
            >
              <span>View on GitHub</span>
              <ExternalLink className="h-3 w-3" />
            </a>
          )}
        </div>
      )}

      {showNewList && (
        <form onSubmit={handleCreateList} className="flex gap-2">
          <input
            type="text"
            value={newListName}
            onChange={(e) => setNewListName(e.target.value)}
            placeholder="List name (e.g. Garage, Tech & Lab, EDC)"
            className="flex-1 rounded-2xl border border-stone-800 bg-[#121210] px-4 py-2 text-sm text-stone-100 placeholder:text-stone-500 focus:border-[#7c9a82] focus:outline-none"
          />
          <button
            type="submit"
            className="rounded-2xl bg-[#5d7a64] px-4 py-2 text-sm font-medium text-stone-50 transition hover:bg-[#6b8b73]"
          >
            Create
          </button>
        </form>
      )}

      <div className="flex flex-col gap-2 sm:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-500" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter saved items..."
            className="w-full rounded-2xl border border-stone-800/80 bg-[#121210] py-2.5 pl-10 pr-3 text-sm text-stone-100 placeholder:text-stone-500 focus:border-[#7c9a82] focus:outline-none"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          aria-label="Filter by status"
          className="rounded-2xl border border-stone-800/80 bg-[#121210] px-3.5 py-2.5 text-sm text-stone-200 focus:border-[#7c9a82] focus:outline-none"
        >
          <option value="all">All statuses</option>
          <option value="researching">Researching</option>
          <option value="shortlisted">Shortlisted</option>
          <option value="decided">Decided</option>
          <option value="purchased">Purchased</option>
        </select>
      </div>

      {filteredItems.length === 0 ? (
        <div className="rounded-3xl border border-stone-800/60 bg-[#181816]/40 p-8 text-center">
          <p className="text-sm text-stone-400">
            No items match this filter yet.
          </p>
          <button
            type="button"
            onClick={onOpenDiscover}
            className="mt-3 inline-flex items-center gap-1.5 rounded-2xl border border-stone-800 bg-[#181816] px-4 py-2 text-xs font-medium text-stone-200 transition hover:bg-stone-800/70"
          >
            <Sparkles className="h-3.5 w-3.5 text-[#9bb8a1]" />
            <span>Discover products with AI</span>
          </button>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {filteredItems.map((item) => (
            <article
              key={item.id}
              className="flex flex-col justify-between rounded-3xl border border-stone-800/60 bg-[#181816]/80 p-5"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[10px] font-medium uppercase ${PRIORITY_BADGE[item.priority]}`}
                      >
                        {item.priority}
                      </span>
                      {item.aiGenerated && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#5d7a64]/20 px-2 py-0.5 text-[10px] font-medium text-[#9bb8a1]">
                          <Sparkles className="h-2.5 w-2.5" />
                          AI Pick
                        </span>
                      )}
                    </div>
                    <h3 className="mt-1.5 truncate text-base font-medium text-stone-100">
                      {item.title}
                    </h3>
                  </div>
                  {item.priceEstimate && (
                    <span className="shrink-0 rounded-xl border border-stone-800 bg-[#121210] px-2.5 py-1 text-xs font-medium text-[#c9a96e]">
                      {item.priceEstimate}
                    </span>
                  )}
                </div>

                {item.description && (
                  <p className="line-clamp-2 text-xs leading-relaxed text-stone-400">
                    {item.description}
                  </p>
                )}

                <textarea
                  defaultValue={item.notes}
                  onBlur={(e) => {
                    if (e.target.value !== item.notes) {
                      onUpdateItem(item.id, { notes: e.target.value });
                    }
                  }}
                  placeholder="Add notes..."
                  rows={2}
                  className="w-full resize-none rounded-2xl border border-stone-800/70 bg-[#121210] px-3.5 py-2 text-xs text-stone-200 placeholder:text-stone-600 focus:border-[#7c9a82] focus:outline-none"
                />
              </div>

              <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 border-t border-stone-800/60 pt-3">
                <div className="flex items-center gap-2">
                  <select
                    value={item.status}
                    onChange={(e) =>
                      onUpdateItem(item.id, { status: e.target.value as ItemStatus })
                    }
                    aria-label="Item status"
                    className="rounded-xl border border-stone-800 bg-[#121210] px-2.5 py-1 text-xs text-stone-200 focus:border-[#7c9a82] focus:outline-none"
                  >
                    {Object.entries(STATUS_LABELS).map(([val, label]) => (
                      <option key={val} value={val}>
                        {label}
                      </option>
                    ))}
                  </select>
                  <select
                    value={item.priority}
                    onChange={(e) =>
                      onUpdateItem(item.id, { priority: e.target.value as ItemPriority })
                    }
                    aria-label="Item priority"
                    className="rounded-xl border border-stone-800 bg-[#121210] px-2.5 py-1 text-xs text-stone-200 focus:border-[#7c9a82] focus:outline-none"
                  >
                    <option value="high">High</option>
                    <option value="medium">Medium</option>
                    <option value="low">Low</option>
                  </select>
                </div>

                <div className="flex items-center gap-2">
                  {item.url && (
                    <a
                      href={item.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="rounded-lg p-1.5 text-zinc-400 transition hover:bg-zinc-800 hover:text-zinc-100"
                      title="Open link"
                    >
                      <ExternalLink className="h-4 w-4" />
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={() => onDeleteItem(item.id)}
                    className="rounded-lg p-1.5 text-zinc-500 transition hover:bg-rose-950/60 hover:text-rose-300"
                    title="Delete item"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
