"use client";

import { useState } from "react";
import {
  Check,
  ExternalLink,
  Github,
  Loader2,
  Plus,
  Search,
  Settings2,
  Sparkles,
  ThumbsDown,
  ThumbsUp,
} from "lucide-react";
import { AI_PROVIDERS, type ScoutSettings } from "@/lib/ai-providers";
import type { DiscoveredProduct, DiscoverResponse, Wishlist } from "@/types/wishlist";

interface DiscoverViewProps {
  wishlists: Wishlist[];
  settings: ScoutSettings;
  isSignedIn: boolean;
  onRequireSignIn: () => Promise<boolean>;
  getIdToken: () => Promise<string | null>;
  onSaveProduct: (product: DiscoveredProduct, wishlistId: string, query: string) => Promise<void>;
  onOpenSettings: () => void;
}

const EXAMPLE_PROMPTS = [
  "Best compact EDC flashlight under €80",
  "Best 4K OLED monitor for coding and gaming",
  "Best quiet wireless mechanical keyboard",
  "Best open-source self-hosted dashboard",
];

export function DiscoverView({
  wishlists,
  settings,
  isSignedIn,
  onRequireSignIn,
  getIdToken,
  onSaveProduct,
  onOpenSettings,
}: DiscoverViewProps) {
  const [query, setQuery] = useState("");
  const [budget, setBudget] = useState("");
  const [currency, setCurrency] = useState("EUR");
  const [includeGitHubRepos, setIncludeGitHubRepos] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<DiscoverResponse | null>(null);
  const [selectedListId, setSelectedListId] = useState("default");
  const [savedKeys, setSavedKeys] = useState<Record<string, boolean>>({});
  const [savingKey, setSavingKey] = useState<string | null>(null);

  const activeProvider =
    AI_PROVIDERS.find((p) => p.id === settings.provider) || AI_PROVIDERS[0];

  async function runSearch(customQuery?: string) {
    const q = (customQuery ?? query).trim();
    if (!q) return;
    if (customQuery) setQuery(customQuery);

    setError(null);
    if (!isSignedIn) {
      const ok = await onRequireSignIn();
      if (!ok) return;
    }

    const token = await getIdToken();
    if (!token) {
      setError("Please sign in to run AI product discovery.");
      return;
    }

    const providerApiKey =
      settings.provider === "github-models"
        ? settings.githubToken
        : settings.apiKeys[settings.provider] || "";

    setLoading(true);
    try {
      const res = await fetch("/api/discover", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          query: q,
          budget,
          currency,
          provider: settings.provider,
          model: settings.model,
          apiKey: providerApiKey,
          customBaseUrl: settings.customBaseUrl,
          includeGitHubRepos,
          githubToken: settings.githubToken,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Search failed. Please try again.");
        return;
      }
      setResult(data);
      setSavedKeys({});
    } catch {
      setError("Network error while searching. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  async function handleAdd(product: DiscoveredProduct, idx: number) {
    const key = `${product.title}-${idx}`;
    if (savedKeys[key]) return;
    setSavingKey(key);
    try {
      await onSaveProduct(product, selectedListId, result?.query || query);
      setSavedKeys((prev) => ({ ...prev, [key]: true }));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save item.");
    } finally {
      setSavingKey(null);
    }
  }

  return (
    <div className="space-y-6">
      <section className="rounded-3xl border border-stone-800/60 bg-[#181816]/80 p-5 sm:p-7">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-[#9bb8a1]">
            <Sparkles className="h-3.5 w-3.5" />
            <span>AI Product Scout</span>
          </div>
          <button
            type="button"
            onClick={onOpenSettings}
            className="inline-flex items-center gap-1.5 rounded-full border border-stone-800 bg-[#121210] px-3 py-1 text-[11px] text-stone-300 transition hover:border-[#7c9a82]/60 hover:text-stone-100"
          >
            <Settings2 className="h-3 w-3 text-[#9bb8a1]" />
            <span>
              {activeProvider.name} · {settings.model}
            </span>
          </button>
        </div>

        <h1 className="text-xl font-medium tracking-tight text-stone-100 sm:text-2xl">
          Find the best gear, then save it in one tap
        </h1>
        <p className="mt-1.5 text-sm leading-relaxed text-stone-400">
          Search across AI providers (OpenCode, GitHub Models, Gemini, OpenRouter, Groq, or local Ollama) and GitHub repositories.
        </p>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            runSearch();
          }}
          className="mt-5 space-y-3"
        >
          <div className="relative">
            <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-500" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="e.g. best torque wrench 1/2 inch for home garage..."
              className="w-full rounded-2xl border border-stone-800/80 bg-[#121210] py-3.5 pl-11 pr-4 text-sm text-stone-100 placeholder:text-stone-500 focus:border-[#7c9a82] focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={budget}
              onChange={(e) => setBudget(e.target.value)}
              placeholder="Max budget (optional)"
              className="w-40 flex-1 rounded-2xl border border-stone-800/80 bg-[#121210] px-3.5 py-2 text-sm text-stone-100 placeholder:text-stone-500 focus:border-[#7c9a82] focus:outline-none sm:flex-none"
            />
            <select
              value={currency}
              onChange={(e) => setCurrency(e.target.value)}
              aria-label="Currency"
              className="rounded-2xl border border-stone-800/80 bg-[#121210] px-3 py-2 text-sm text-stone-200 focus:border-[#7c9a82] focus:outline-none"
            >
              <option value="EUR">EUR (€)</option>
              <option value="USD">USD ($)</option>
              <option value="GBP">GBP (£)</option>
            </select>
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-2xl border border-stone-800/80 bg-[#121210] px-3.5 py-2 text-xs text-stone-300">
              <input
                type="checkbox"
                checked={includeGitHubRepos}
                onChange={(e) => setIncludeGitHubRepos(e.target.checked)}
                className="accent-[#5d7a64]"
              />
              <Github className="h-3.5 w-3.5" />
              <span>GitHub repos</span>
            </label>
            <button
              type="submit"
              disabled={loading || !query.trim()}
              className="inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-[#5d7a64] px-5 py-2.5 text-sm font-medium text-stone-50 transition hover:bg-[#6b8b73] disabled:cursor-not-allowed disabled:opacity-50 sm:ml-auto sm:w-auto"
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Scouting...</span>
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" />
                  <span>Search Best Picks</span>
                </>
              )}
            </button>
          </div>
        </form>

        {!result && !loading && (
          <div className="mt-4 flex flex-wrap gap-2">
            {EXAMPLE_PROMPTS.map((sample) => (
              <button
                key={sample}
                type="button"
                onClick={() => runSearch(sample)}
                className="rounded-full border border-stone-800/80 bg-[#121210] px-3.5 py-1.5 text-xs text-stone-300 transition hover:border-[#7c9a82]/60 hover:text-stone-100"
              >
                {sample}
              </button>
            ))}
          </div>
        )}
      </section>

      {error && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-rose-500/30 bg-rose-950/20 px-4 py-3 text-sm text-rose-200"
        >
          <span>{error}</span>
          <button
            type="button"
            onClick={onOpenSettings}
            className="rounded-xl border border-rose-400/30 px-3 py-1 text-xs font-medium hover:bg-rose-900/30"
          >
            Open Settings
          </button>
        </div>
      )}

      {result && (
        <section className="space-y-4">
          <div className="flex flex-col justify-between gap-3 rounded-2xl border border-stone-800/60 bg-[#181816]/60 p-4 sm:flex-row sm:items-center">
            <div className="space-y-1">
              <p className="text-xs font-medium uppercase tracking-wider text-stone-400">
                Scout Summary
              </p>
              <p className="text-sm text-stone-200">{result.summary}</p>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <label htmlFor="target-list" className="text-xs text-stone-400">
                Save to:
              </label>
              <select
                id="target-list"
                value={selectedListId}
                onChange={(e) => setSelectedListId(e.target.value)}
                className="rounded-xl border border-stone-800 bg-[#121210] px-3 py-1.5 text-xs text-stone-100 focus:border-[#7c9a82] focus:outline-none"
              >
                <option value="default">General Wishlist</option>
                {wishlists.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            {result.candidates.map((item, idx) => {
              const key = `${item.title}-${idx}`;
              const isSaved = Boolean(savedKeys[key]);
              const isSaving = savingKey === key;

              return (
                <article
                  key={key}
                  className="flex flex-col justify-between rounded-3xl border border-stone-800/60 bg-[#181816]/80 p-5 sm:p-6"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        {item.bestFor && (
                          <span className="mb-1.5 inline-block rounded-full bg-[#5d7a64]/20 px-2.5 py-0.5 text-[11px] font-medium text-[#9bb8a1]">
                            {item.bestFor}
                          </span>
                        )}
                        <h2 className="text-base font-medium text-stone-100">{item.title}</h2>
                      </div>
                      <span className="shrink-0 rounded-xl border border-stone-800 bg-[#121210] px-2.5 py-1 text-xs font-medium text-[#c9a96e]">
                        {item.priceEstimate}
                      </span>
                    </div>

                    <p className="text-sm leading-relaxed text-stone-300">{item.description}</p>

                    {item.specs.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {item.specs.map((spec, sIdx) => (
                          <span
                            key={sIdx}
                            className="rounded-lg bg-stone-800/60 px-2.5 py-0.5 text-[11px] text-stone-300"
                          >
                            {spec}
                          </span>
                        ))}
                      </div>
                    )}

                    <div className="grid gap-2 pt-1 text-xs sm:grid-cols-2">
                      {item.pros.length > 0 && (
                        <div className="space-y-1">
                          <div className="flex items-center gap-1 font-medium text-[#9bb8a1]">
                            <ThumbsUp className="h-3 w-3" />
                            <span>Pros</span>
                          </div>
                          <ul className="space-y-0.5 text-stone-300">
                            {item.pros.map((p, pIdx) => (
                              <li key={pIdx}>• {p}</li>
                            ))}
                          </ul>
                        </div>
                      )}
                      {item.cons.length > 0 && (
                        <div className="space-y-1">
                          <div className="flex items-center gap-1 font-medium text-[#c9a96e]">
                            <ThumbsDown className="h-3 w-3" />
                            <span>Trade-offs</span>
                          </div>
                          <ul className="space-y-0.5 text-stone-400">
                            {item.cons.map((c, cIdx) => (
                              <li key={cIdx}>• {c}</li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="mt-4 flex items-center justify-between gap-2 border-t border-stone-800/60 pt-3.5">
                    {item.url ? (
                      <a
                        href={item.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 text-xs font-medium text-stone-400 transition hover:text-stone-200"
                      >
                        <span>View source</span>
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    ) : (
                      <span />
                    )}

                    <button
                      type="button"
                      disabled={isSaved || isSaving}
                      onClick={() => handleAdd(item, idx)}
                      className={`inline-flex items-center gap-1.5 rounded-2xl px-4 py-2 text-xs font-medium transition ${
                        isSaved
                          ? "bg-[#5d7a64]/20 text-[#9bb8a1]"
                          : "bg-[#5d7a64] text-stone-50 hover:bg-[#6b8b73]"
                      }`}
                    >
                      {isSaving ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : isSaved ? (
                        <Check className="h-3.5 w-3.5" />
                      ) : (
                        <Plus className="h-3.5 w-3.5" />
                      )}
                      <span>{isSaved ? "Added" : "Add to Wishlist"}</span>
                    </button>
                  </div>
                </article>
              );
            })}
          </div>

          {result.groundingSources.length > 0 && (
            <div className="rounded-xl border border-zinc-800/70 bg-zinc-950/60 p-3 text-xs text-zinc-400">
              <span className="font-medium text-zinc-300">Sources: </span>
              <span className="inline-flex flex-wrap gap-x-3 gap-y-1">
                {result.groundingSources.map((src, i) => (
                  <a
                    key={i}
                    href={src.uri}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="underline decoration-zinc-700 hover:text-zinc-200"
                  >
                    {src.title}
                  </a>
                ))}
              </span>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
