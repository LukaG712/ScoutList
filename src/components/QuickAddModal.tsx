"use client";

import { useState } from "react";
import { Link2, Loader2, X } from "lucide-react";
import type { ItemPriority, ItemStatus, Wishlist } from "@/types/wishlist";
import type { NewWishlistItemInput } from "@/lib/wishlist-store";

interface QuickAddModalProps {
  open: boolean;
  onClose: () => void;
  wishlists: Wishlist[];
  getIdToken: () => Promise<string | null>;
  onSave: (input: NewWishlistItemInput) => Promise<void>;
}

export function QuickAddModal({
  open,
  onClose,
  wishlists,
  getIdToken,
  onSave,
}: QuickAddModalProps) {
  const [url, setUrl] = useState("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [priceEstimate, setPriceEstimate] = useState("");
  const [wishlistId, setWishlistId] = useState("default");
  const [priority, setPriority] = useState<ItemPriority>("medium");
  const [status, setStatus] = useState<ItemStatus>("researching");
  const [notes, setNotes] = useState("");
  const [extracting, setExtracting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  async function handleExtractUrl() {
    if (!url.trim()) return;
    setError(null);
    setExtracting(true);
    try {
      const token = await getIdToken();
      if (!token) {
        setError("Please sign in first.");
        return;
      }
      const res = await fetch("/api/extract-url", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ url: url.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not extract details from URL.");
        return;
      }
      if (data.title && !title) setTitle(data.title);
      if (data.description && !description) setDescription(data.description);
      if (data.priceEstimate && !priceEstimate) setPriceEstimate(data.priceEstimate);
    } catch {
      setError("Failed to fetch URL metadata.");
    } finally {
      setExtracting(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) {
      setError("Product title is required.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await onSave({
        wishlistId,
        title: title.trim(),
        description: description.trim(),
        priceEstimate: priceEstimate.trim(),
        status,
        priority,
        url: url.trim(),
        notes: notes.trim(),
        aiGenerated: false,
      });
      setUrl("");
      setTitle("");
      setDescription("");
      setPriceEstimate("");
      setNotes("");
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save item.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-0 backdrop-blur-md transition-opacity duration-300 sm:items-center sm:p-4">
      <div className="w-full max-w-lg rounded-t-3xl border border-stone-800/70 bg-[#181816] p-6 shadow-2xl sm:rounded-3xl">
        <div className="flex items-center justify-between border-b border-stone-800/60 pb-3.5">
          <h2 className="text-base font-medium tracking-tight text-stone-100">Quick Add Item</h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-1.5 text-stone-400 transition hover:bg-stone-800/70 hover:text-stone-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Link2 className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-500" />
              <input
                type="url"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="Paste product URL (optional)"
                className="w-full rounded-2xl border border-stone-800/80 bg-[#121210] py-2.5 pl-10 pr-3 text-sm text-stone-100 placeholder:text-stone-500 focus:border-[#7c9a82] focus:outline-none"
              />
            </div>
            <button
              type="button"
              onClick={handleExtractUrl}
              disabled={extracting || !url.trim()}
              className="rounded-2xl border border-stone-700/70 bg-stone-800/70 px-3.5 py-2 text-xs font-medium text-stone-200 transition hover:bg-stone-800 disabled:opacity-50"
            >
              {extracting ? <Loader2 className="h-4 w-4 animate-spin" /> : "Auto-fill"}
            </button>
          </div>

          <input
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Product name"
            className="w-full rounded-2xl border border-stone-800/80 bg-[#121210] px-4 py-2.5 text-sm text-stone-100 placeholder:text-stone-500 focus:border-[#7c9a82] focus:outline-none"
          />

          <div className="grid grid-cols-2 gap-2.5">
            <input
              type="text"
              value={priceEstimate}
              onChange={(e) => setPriceEstimate(e.target.value)}
              placeholder="Price (e.g. €149)"
              className="rounded-2xl border border-stone-800/80 bg-[#121210] px-4 py-2.5 text-sm text-stone-100 placeholder:text-stone-500 focus:border-[#7c9a82] focus:outline-none"
            />
            <select
              value={wishlistId}
              onChange={(e) => setWishlistId(e.target.value)}
              className="rounded-2xl border border-stone-800/80 bg-[#121210] px-3.5 py-2.5 text-sm text-stone-200 focus:border-[#7c9a82] focus:outline-none"
            >
              <option value="default">General Wishlist</option>
              {wishlists.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.name}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as ItemStatus)}
              className="rounded-2xl border border-stone-800/80 bg-[#121210] px-3.5 py-2.5 text-sm text-stone-200 focus:border-[#7c9a82] focus:outline-none"
            >
              <option value="researching">Researching</option>
              <option value="shortlisted">Shortlisted</option>
              <option value="decided">Decided</option>
              <option value="purchased">Purchased</option>
            </select>
            <select
              value={priority}
              onChange={(e) => setPriority(e.target.value as ItemPriority)}
              className="rounded-2xl border border-stone-800/80 bg-[#121210] px-3.5 py-2.5 text-sm text-stone-200 focus:border-[#7c9a82] focus:outline-none"
            >
              <option value="high">High Priority</option>
              <option value="medium">Medium Priority</option>
              <option value="low">Low Priority</option>
            </select>
          </div>

          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Short summary (optional)"
            rows={2}
            className="w-full resize-none rounded-2xl border border-stone-800/80 bg-[#121210] px-4 py-2.5 text-sm text-stone-100 placeholder:text-stone-500 focus:border-[#7c9a82] focus:outline-none"
          />

          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Personal notes (optional)"
            rows={2}
            className="w-full resize-none rounded-2xl border border-stone-800/80 bg-[#121210] px-4 py-2.5 text-sm text-stone-100 placeholder:text-stone-500 focus:border-[#7c9a82] focus:outline-none"
          />

          {error && (
            <p role="alert" className="text-xs text-rose-300">
              {error}
            </p>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-2xl border border-stone-700/70 px-4 py-2 text-sm text-stone-300 transition hover:bg-stone-800/70"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-2xl bg-[#5d7a64] px-5 py-2 text-sm font-medium text-stone-50 transition hover:bg-[#6b8b73] disabled:opacity-50"
            >
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>Save Item</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
