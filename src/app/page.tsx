"use client";

import { useEffect, useState } from "react";
import { onAuthStateChanged, type User } from "firebase/auth";
import {
  collection,
  onSnapshot,
  orderBy,
  query,
  where,
  type Unsubscribe,
} from "firebase/firestore";
import {
  BookmarkCheck,
  BookOpen,
  Github,
  LogOut,
  Plus,
  Settings2,
  Sparkles,
} from "lucide-react";
import {
  auth,
  db,
  handleFirestoreError,
  OperationType,
  signInWithGitHub,
  signInWithGoogle,
  signOutUser,
} from "@/lib/firebase";
import { DEFAULT_SETTINGS, type ScoutSettings } from "@/lib/ai-providers";
import {
  addWishlistItem,
  createWishlist,
  deleteWishlistItem,
  updateWishlistItem,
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
  const [user, setUser] = useState<User | null>(null);
  const [activeTab, setActiveTab] = useState<Tab>("discover");
  const [wishlists, setWishlists] = useState<Wishlist[]>([]);
  const [items, setItems] = useState<WishlistItem[]>([]);
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settings, setSettings] = useState<ScoutSettings>(DEFAULT_SETTINGS);
  const [authBanner, setAuthBanner] = useState<string | null>(null);
  const [isEmbedded, setIsEmbedded] = useState(false);

  useEffect(() => {
    setIsEmbedded(window.self !== window.top);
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

    let unsubLists: Unsubscribe | null = null;
    let unsubItems: Unsubscribe | null = null;

    const unsubAuth = onAuthStateChanged(auth, (currentUser) => {
      unsubLists?.();
      unsubItems?.();
      unsubLists = null;
      unsubItems = null;

      setUser(currentUser);
      if (!currentUser) {
        setWishlists([]);
        setItems([]);
        return;
      }

      const listsQuery = query(
        collection(db, "wishlists"),
        where("ownerId", "==", currentUser.uid),
        orderBy("createdAt", "asc")
      );
      unsubLists = onSnapshot(
        listsQuery,
        (snap) => {
          setWishlists(
            snap.docs.map((d) => ({
              id: d.id,
              ...(d.data() as Omit<Wishlist, "id">),
            }))
          );
        },
        (err) => handleFirestoreError(err, OperationType.LIST, "wishlists")
      );

      const itemsQuery = query(
        collection(db, "wishlistItems"),
        where("ownerId", "==", currentUser.uid),
        orderBy("createdAt", "desc")
      );
      unsubItems = onSnapshot(
        itemsQuery,
        (snap) => {
          setItems(
            snap.docs.map((d) => ({
              id: d.id,
              ...(d.data() as Omit<WishlistItem, "id">),
            }))
          );
        },
        (err) => handleFirestoreError(err, OperationType.LIST, "wishlistItems")
      );
    });

    return () => {
      unsubAuth();
      unsubLists?.();
      unsubItems?.();
    };
  }, []);

  function handleSaveSettings(next: ScoutSettings) {
    setSettings(next);
    try {
      localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota errors
    }
  }

  async function ensureSignedIn(provider: "google" | "github" = "google"): Promise<boolean> {
    if (auth.currentUser) return true;
    setAuthBanner(null);
    try {
      const signedInUser =
        provider === "github" ? await signInWithGitHub() : await signInWithGoogle();
      return Boolean(signedInUser);
    } catch (err) {
      const code = (err as { code?: string })?.code || "";
      if (code === "auth/operation-not-allowed") {
        setAuthBanner(
          "GitHub Sign-In is not enabled in Authentication settings yet. Use Google Sign-In or enable the GitHub provider with your OAuth App credentials."
        );
      } else if (
        code === "auth/popup-blocked" ||
        code === "auth/popup-closed-by-user" ||
        code === "auth/cancelled-popup-request" ||
        code === "auth/unauthorized-domain"
      ) {
        setAuthBanner("Sign-in popup was blocked or closed. Open in a browser tab to sign in.");
      } else {
        setAuthBanner("Could not complete sign-in. Please try again.");
      }
      return false;
    }
  }

  async function getIdToken(): Promise<string | null> {
    if (!auth.currentUser) return null;
    return auth.currentUser.getIdToken();
  }

  async function handleSaveDiscoveredProduct(
    product: DiscoveredProduct,
    wishlistId: string,
    sourceQuery: string
  ) {
    const ok = await ensureSignedIn();
    if (!ok) throw new Error("Sign in required to save items.");

    await addWishlistItem({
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
  }

  async function handleQuickAddSave(input: NewWishlistItemInput) {
    const ok = await ensureSignedIn();
    if (!ok) throw new Error("Sign in required to save items.");
    await addWishlistItem(input);
  }

  async function handleCreateList(name: string) {
    const ok = await ensureSignedIn();
    if (!ok) return;
    await createWishlist(name);
  }

  return (
    <div className="min-h-screen overflow-x-hidden pb-28 md:pb-12">
      <header className="sticky top-0 z-30 border-b border-zinc-800/80 bg-[#0b0d12]/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600/20 text-indigo-400">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <span className="text-base font-semibold tracking-tight text-zinc-50">
                ScoutList
              </span>
              <span className="ml-2 hidden rounded-full border border-zinc-800 bg-zinc-900 px-2 py-0.5 text-[11px] text-zinc-400 sm:inline-block">
                AI Wishlist
              </span>
            </div>
          </div>

          <nav className="hidden items-center gap-1 rounded-xl border border-zinc-800 bg-zinc-900/80 p-1 md:flex">
            <button
              type="button"
              onClick={() => setActiveTab("discover")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-medium transition ${
                activeTab === "discover"
                  ? "bg-indigo-600 text-white"
                  : "text-zinc-400 hover:text-zinc-100"
              }`}
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>Discover</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("wishlists")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-medium transition ${
                activeTab === "wishlists"
                  ? "bg-indigo-600 text-white"
                  : "text-zinc-400 hover:text-zinc-100"
              }`}
            >
              <BookmarkCheck className="h-3.5 w-3.5" />
              <span>Wishlists ({items.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("reader")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-medium transition ${
                activeTab === "reader"
                  ? "bg-indigo-600 text-white"
                  : "text-zinc-400 hover:text-zinc-100"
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
              className="rounded-xl border border-zinc-800 bg-zinc-900 p-2 text-zinc-300 transition hover:bg-zinc-800 hover:text-white"
              title="AI Providers & GitHub Settings"
            >
              <Settings2 className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={async () => {
                if (await ensureSignedIn()) setQuickAddOpen(true);
              }}
              className="hidden items-center gap-1.5 rounded-xl border border-zinc-700 bg-zinc-900 px-3 py-1.5 text-xs font-medium text-zinc-200 transition hover:bg-zinc-800 sm:inline-flex"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Quick Add</span>
            </button>

            {user ? (
              <div className="flex items-center gap-2">
                <span className="hidden max-w-[120px] truncate text-xs text-zinc-400 sm:inline">
                  {user.displayName || user.email}
                </span>
                <button
                  type="button"
                  onClick={() => signOutUser()}
                  className="rounded-xl border border-zinc-800 bg-zinc-900 p-2 text-zinc-400 hover:text-zinc-100"
                  title="Sign out"
                >
                  <LogOut className="h-4 w-4" />
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => ensureSignedIn("github")}
                  className="inline-flex items-center gap-1 rounded-xl border border-zinc-700 bg-zinc-900 px-2.5 py-1.5 text-xs font-medium text-zinc-200 transition hover:bg-zinc-800"
                  title="Sign in with GitHub"
                >
                  <Github className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">GitHub</span>
                </button>
                <button
                  type="button"
                  onClick={() => ensureSignedIn("google")}
                  className="rounded-xl bg-zinc-100 px-3 py-1.5 text-xs font-semibold text-zinc-900 transition hover:bg-white"
                >
                  Sign in with Google
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      <main className={`mx-auto px-4 py-6 sm:px-6 ${activeTab === "reader" ? "max-w-7xl" : "max-w-5xl"}`}>
        {authBanner && (
          <div
            role="alert"
            className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-500/40 bg-amber-950/30 px-4 py-3 text-xs text-amber-200"
          >
            <span>{authBanner}</span>
            {isEmbedded && typeof window !== "undefined" && (
              <a
                href={window.location.href}
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold underline"
              >
                Open in Browser to Sign In
              </a>
            )}
          </div>
        )}

        {activeTab === "discover" ? (
          <DiscoverView
            wishlists={wishlists}
            settings={settings}
            isSignedIn={Boolean(user)}
            onRequireSignIn={() => ensureSignedIn("google")}
            getIdToken={getIdToken}
            onSaveProduct={handleSaveDiscoveredProduct}
            onOpenSettings={() => setSettingsOpen(true)}
          />
        ) : activeTab === "wishlists" ? (
          <WishlistsView
            wishlists={wishlists}
            items={items}
            settings={settings}
            isSignedIn={Boolean(user)}
            onSignIn={() => ensureSignedIn("google")}
            getIdToken={getIdToken}
            onCreateList={handleCreateList}
            onUpdateItem={updateWishlistItem}
            onDeleteItem={deleteWishlistItem}
            onOpenDiscover={() => setActiveTab("discover")}
            onOpenSettings={() => setSettingsOpen(true)}
          />
        ) : (
          <MarkdownReaderView
            settings={settings}
            wishlists={wishlists}
            items={items}
            isSignedIn={Boolean(user)}
            onRequireSignIn={() => ensureSignedIn("google")}
            getIdToken={getIdToken}
            onImportItem={handleQuickAddSave}
            onOpenSettings={() => setSettingsOpen(true)}
          />
        )}
      </main>

      {/* Mobile bottom navigation */}
      <nav className="fixed inset-x-0 bottom-0 z-40 flex items-center justify-around border-t border-zinc-800 bg-[#0b0d12]/95 px-2 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] backdrop-blur-md md:hidden">
        <button
          type="button"
          onClick={() => setActiveTab("discover")}
          className={`flex flex-1 flex-col items-center gap-1 rounded-xl py-1.5 text-[11px] font-medium ${
            activeTab === "discover" ? "text-indigo-400" : "text-zinc-400"
          }`}
        >
          <Sparkles className="h-5 w-5" />
          <span>Discover</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("wishlists")}
          className={`flex flex-1 flex-col items-center gap-1 rounded-xl py-1.5 text-[11px] font-medium ${
            activeTab === "wishlists" ? "text-indigo-400" : "text-zinc-400"
          }`}
        >
          <BookmarkCheck className="h-5 w-5" />
          <span>Lists ({items.length})</span>
        </button>
        <button
          type="button"
          onClick={async () => {
            if (await ensureSignedIn()) setQuickAddOpen(true);
          }}
          className="flex flex-col items-center justify-center rounded-2xl bg-indigo-600 px-4 py-2 text-white shadow-lg shadow-indigo-950/50"
          aria-label="Quick Add"
        >
          <Plus className="h-5 w-5" />
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("reader")}
          className={`flex flex-1 flex-col items-center gap-1 rounded-xl py-1.5 text-[11px] font-medium ${
            activeTab === "reader" ? "text-indigo-400" : "text-zinc-400"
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
        getIdToken={getIdToken}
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
