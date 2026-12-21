"use client";

import { useEffect, useState } from "react";
import {
  BookmarkCheck,
  BookOpen,
  Plus,
  Settings2,
  Sparkles,
} from "lucide-react";
import { DEFAULT_SETTINGS, type ScoutSettings } from "@/lib/ai-providers";
import {
  addLocalWishlistItem,
  createLocalWishlist,
  deleteLocalWishlistItem,
  loadLocalItems,
  loadLocalWishlists,
  updateLocalWishlistItem,
  type NewWishlistItemInput,
} from "@/lib/wishlist-store";
import { DiscoverView } from "@/components/DiscoverView";
import { WishlistsView } from "@/components/WishlistsView";
import { MarkdownReaderView } from "@/components/MarkdownReaderView";
import { QuickAddModal } from "@/components/QuickAddModal";
import { SettingsModal } from "@/components/SettingsModal";
import type { DiscoveredProduct, Wishlist, WishlistItem } from "@/types/wishlist";

type Tab = "discover" | "wishlists" | "reader";
const SETTINGS_STORAGE_KEY = "scoutlist_settings_v1";

export default function HomePage() {
  const [activeTab, setActiveTab] = useState<Tab>("discover");
  const [wishlists, setWishlists] = useState<Wishlist[]>([]);
  const [items, setItems] = useState<WishlistItem[]>([]);
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settings, setSettings] = useState<ScoutSettings>(DEFAULT_SETTINGS);

  useEffect(() => {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
    try {
      const saved = localStorage.getItem(SETTINGS_STORAGE_KEY);
      if (saved) {
        setSettings({ ...DEFAULT_SETTINGS, ...JSON.parse(saved) });
      }
    } catch {
      // Ignore invalid local settings
    }
    setWishlists(loadLocalWishlists());
    setItems(loadLocalItems());
  }, []);

  function handleSaveSettings(next: ScoutSettings) {
    setSettings(next);
    try {
      localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota errors
    }
  }

  async function handleSaveDiscoveredProduct(
    product: DiscoveredProduct,
    wishlistId: string,
    sourceQuery: string
  ) {
    const created = addLocalWishlistItem({
      wishlistId,
      title: product.title,
      description: product.description,
      priceEstimate: product.priceEstimate,
      status: "researching",
      priority: "medium",
      url: product.url,
      pros: product.pros,
      cons: product.cons,
      specs: product.specs,
      notes: product.bestFor ? `AI tag: ${product.bestFor}` : "",
      aiGenerated: true,
      sourceQuery,
    });
    setItems((prev) => [created, ...prev]);
  }

  async function handleQuickAddSave(input: NewWishlistItemInput) {
    const created = addLocalWishlistItem(input);
    setItems((prev) => [created, ...prev]);
  }

  async function handleCreateList(name: string) {
    const created = createLocalWishlist(name);
    setWishlists((prev) => [...prev, created]);
  }

  async function handleUpdateItem(
    itemId: string,
    updates: Partial<Pick<WishlistItem, "status" | "priority" | "notes" | "wishlistId">>
  ) {
    setItems(updateLocalWishlistItem(itemId, updates));
  }

  async function handleDeleteItem(itemId: string) {
    setItems(deleteLocalWishlistItem(itemId));
  }

  return (
    <div className="min-h-screen overflow-x-hidden pb-28 md:pb-14">
      <header className="sticky top-0 z-30 border-b border-stone-800/40 bg-[#111110]/80 backdrop-blur-xl">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-2xl bg-[#5d7a64]/15 text-[#9bb8a1]">
              <Sparkles className="h-4 w-4" />
            </div>
            <div>
              <span className="text-base font-medium tracking-tight text-stone-100">
                ScoutList
              </span>
              <span className="ml-2 hidden rounded-full border border-stone-800/80 bg-[#181816] px-2.5 py-0.5 text-[11px] text-stone-400 sm:inline-block">
                On-Device · Offline-First
              </span>
            </div>
          </div>

          <nav className="hidden items-center gap-1 rounded-2xl border border-stone-800/60 bg-[#181816]/80 p-1 md:flex">
            <button
              type="button"
              onClick={() => setActiveTab("discover")}
              className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-1.5 text-xs font-medium transition-all duration-200 ${
                activeTab === "discover"
                  ? "bg-[#5d7a64] text-stone-50 shadow-sm"
                  : "text-stone-400 hover:text-stone-100"
              }`}
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>Discover</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("wishlists")}
              className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-1.5 text-xs font-medium transition-all duration-200 ${
                activeTab === "wishlists"
                  ? "bg-[#5d7a64] text-stone-50 shadow-sm"
                  : "text-stone-400 hover:text-stone-100"
              }`}
            >
              <BookmarkCheck className="h-3.5 w-3.5" />
              <span>Wishlists ({items.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("reader")}
              className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-1.5 text-xs font-medium transition-all duration-200 ${
                activeTab === "reader"
                  ? "bg-[#5d7a64] text-stone-50 shadow-sm"
                  : "text-stone-400 hover:text-stone-100"
              }`}
            >
              <BookOpen className="h-3.5 w-3.5" />
              <span>Reader</span>
            </button>
          </nav>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className="rounded-2xl border border-stone-800/70 bg-[#181816] p-2 text-stone-300 transition hover:bg-stone-800/70 hover:text-stone-100"
              title="AI Providers & GitHub Settings"
            >
              <Settings2 className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={() => setQuickAddOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-2xl border border-stone-800/80 bg-[#181816] px-3.5 py-2 text-xs font-medium text-stone-200 transition hover:bg-stone-800/70"
            >
              <Plus className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Quick Add</span>
            </button>
          </div>
        </div>
      </header>

      <main className={`mx-auto px-4 py-7 sm:px-6 ${activeTab === "reader" ? "max-w-7xl" : "max-w-5xl"}`}>
        {activeTab === "discover" ? (
          <DiscoverView
            wishlists={wishlists}
            settings={settings}
            onSaveProduct={handleSaveDiscoveredProduct}
            onOpenSettings={() => setSettingsOpen(true)}
          />
        ) : activeTab === "wishlists" ? (
          <WishlistsView
            wishlists={wishlists}
            items={items}
            settings={settings}
            onCreateList={handleCreateList}
            onUpdateItem={handleUpdateItem}
            onDeleteItem={handleDeleteItem}
            onOpenDiscover={() => setActiveTab("discover")}
            onOpenSettings={() => setSettingsOpen(true)}
          />
        ) : (
          <MarkdownReaderView
            settings={settings}
            wishlists={wishlists}
            items={items}
            onImportItem={handleQuickAddSave}
            onOpenSettings={() => setSettingsOpen(true)}
          />
        )}
      </main>

      {/* Mobile bottom navigation */}
      <nav className="fixed inset-x-0 bottom-0 z-40 flex items-center justify-around border-t border-stone-800/50 bg-[#111110]/90 px-2 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] backdrop-blur-xl md:hidden">
        <button
          type="button"
          onClick={() => setActiveTab("discover")}
          className={`flex flex-1 flex-col items-center gap-1 rounded-2xl py-1.5 text-[11px] font-medium transition ${
            activeTab === "discover" ? "text-[#9bb8a1]" : "text-stone-400"
          }`}
        >
          <Sparkles className="h-5 w-5" />
          <span>Discover</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("wishlists")}
          className={`flex flex-1 flex-col items-center gap-1 rounded-2xl py-1.5 text-[11px] font-medium transition ${
            activeTab === "wishlists" ? "text-[#9bb8a1]" : "text-stone-400"
          }`}
        >
          <BookmarkCheck className="h-5 w-5" />
          <span>Lists ({items.length})</span>
        </button>
        <button
          type="button"
          onClick={() => setQuickAddOpen(true)}
          className="flex flex-col items-center justify-center rounded-2xl bg-[#5d7a64] px-4 py-2 text-stone-50 shadow-lg shadow-black/30 transition active:scale-95"
          aria-label="Quick Add"
        >
          <Plus className="h-5 w-5" />
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("reader")}
          className={`flex flex-1 flex-col items-center gap-1 rounded-2xl py-1.5 text-[11px] font-medium transition ${
            activeTab === "reader" ? "text-[#9bb8a1]" : "text-stone-400"
          }`}
        >
          <BookOpen className="h-5 w-5" />
          <span>Reader</span>
        </button>
      </nav>

      <QuickAddModal
        open={quickAddOpen}
        onClose={() => setQuickAddOpen(false)}
        wishlists={wishlists}
        onSave={handleQuickAddSave}
      />

      <SettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        settings={settings}
        onSave={handleSaveSettings}
      />
    </div>
  );
}
