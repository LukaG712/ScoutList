"use client";

import { useState } from "react";
import { Cpu, Github, KeyRound, X } from "lucide-react";
import {
  AI_PROVIDERS,
  type AIProviderId,
  type ScoutSettings,
} from "@/lib/ai-providers";

interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
  settings: ScoutSettings;
  onSave: (next: ScoutSettings) => void;
}

export function SettingsModal({
  open,
  onClose,
  settings,
  onSave,
}: SettingsModalProps) {
  const [draft, setDraft] = useState<ScoutSettings>(settings);

  if (!open) return null;

  const activeProvider =
    AI_PROVIDERS.find((p) => p.id === draft.provider) || AI_PROVIDERS[0];

  function handleProviderChange(providerId: AIProviderId) {
    const meta = AI_PROVIDERS.find((p) => p.id === providerId) || AI_PROVIDERS[0];
    setDraft((prev) => ({
      ...prev,
      provider: providerId,
      model: meta.defaultModel,
    }));
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    onSave(draft);
    onClose();
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 p-0 backdrop-blur-sm sm:items-center sm:p-4">
      <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-t-2xl border border-zinc-800 bg-zinc-900 p-5 shadow-2xl sm:rounded-2xl">
        <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
          <h2 className="text-base font-semibold text-zinc-100">
            AI Providers &amp; GitHub Sync
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-5">
          <section className="space-y-3">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-indigo-400">
              <Cpu className="h-3.5 w-3.5" />
              <span>AI Search Provider</span>
            </div>

            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {AI_PROVIDERS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => handleProviderChange(p.id)}
                  className={`rounded-xl border px-2.5 py-2 text-left text-xs transition ${
                    draft.provider === p.id
                      ? "border-indigo-500 bg-indigo-600/20 text-white"
                      : "border-zinc-800 bg-zinc-950/70 text-zinc-300 hover:border-zinc-700"
                  }`}
                >
                  <div className="font-medium">{p.name}</div>
                  <div className="mt-0.5 text-[10px] text-zinc-400">
                    {p.freeTierNote}
                  </div>
                </button>
              ))}
            </div>

            <p className="text-xs text-zinc-400">{activeProvider.description}</p>

            <div className="space-y-2">
              <label className="block text-xs font-medium text-zinc-300">
                Model
              </label>
              <div className="flex flex-wrap gap-1.5">
                {activeProvider.presets.map((preset) => (
                  <button
                    key={preset.model}
                    type="button"
                    onClick={() =>
                      setDraft((prev) => ({ ...prev, model: preset.model }))
                    }
                    className={`rounded-full px-2.5 py-1 text-[11px] transition ${
                      draft.model === preset.model
                        ? "bg-indigo-600 text-white"
                        : "border border-zinc-700 bg-zinc-950 text-zinc-300 hover:border-zinc-600"
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
              <input
                type="text"
                value={draft.model}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, model: e.target.value }))
                }
                placeholder="Model ID"
                className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs text-zinc-100 focus:border-indigo-500 focus:outline-none"
              />
            </div>

            {draft.provider === "custom" && (
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-300">
                  OpenAI-Compatible Endpoint URL
                </label>
                <input
                  type="url"
                  value={draft.customBaseUrl}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      customBaseUrl: e.target.value,
                    }))
                  }
                  placeholder="http://localhost:11434/v1/chat/completions"
                  className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs text-zinc-100 focus:border-indigo-500 focus:outline-none"
                />
              </div>
            )}

            {draft.provider !== "github-models" && (
              <div>
                <label className="mb-1 flex items-center gap-1.5 text-xs font-medium text-zinc-300">
                  <KeyRound className="h-3.5 w-3.5 text-zinc-400" />
                  <span>
                    {activeProvider.name} API Key{" "}
                    {activeProvider.requiresKey ? "" : "(Optional)"}
                  </span>
                </label>
                <input
                  type="password"
                  value={draft.apiKeys[draft.provider] || ""}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      apiKeys: {
                        ...prev.apiKeys,
                        [draft.provider]: e.target.value,
                      },
                    }))
                  }
                  placeholder="Stored locally in your browser"
                  className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs text-zinc-100 focus:border-indigo-500 focus:outline-none"
                />
              </div>
            )}
          </section>

          <section className="space-y-3 border-t border-zinc-800 pt-4">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-emerald-400">
              <Github className="h-3.5 w-3.5" />
              <span>GitHub Integration (Models + Repo Sync)</span>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-300">
                GitHub Personal Access Token
              </label>
              <input
                type="password"
                value={draft.githubToken}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, githubToken: e.target.value }))
                }
                placeholder="ghp_... or github_pat_... (used for GitHub Models & Repo Sync)"
                className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs text-zinc-100 focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              <input
                type="text"
                value={draft.githubRepo}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, githubRepo: e.target.value }))
                }
                placeholder="owner/repo (e.g. LukaG712/MySpace)"
                className="rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs text-zinc-100 focus:border-indigo-500 focus:outline-none sm:col-span-2"
              />
              <input
                type="text"
                value={draft.githubBranch}
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    githubBranch: e.target.value,
                  }))
                }
                placeholder="Branch (main)"
                className="rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs text-zinc-100 focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <input
              type="text"
              value={draft.githubPath}
              onChange={(e) =>
                setDraft((prev) => ({ ...prev, githubPath: e.target.value }))
              }
              placeholder="Target file path (e.g. wishlist.md or garage/wishlist.md)"
              className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs text-zinc-100 focus:border-indigo-500 focus:outline-none"
            />
          </section>

          <div className="flex justify-end gap-2 border-t border-zinc-800 pt-3">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-zinc-700 px-4 py-2 text-xs text-zinc-300 hover:bg-zinc-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-xl bg-indigo-600 px-5 py-2 text-xs font-medium text-white hover:bg-indigo-500"
            >
              Save Settings
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
