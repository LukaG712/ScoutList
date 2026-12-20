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
  LogOut,
  Plus,
  Sparkles,
} from "lucide-react";
import {
  auth,
  db,
  handleFirestoreError,
  OperationType,
  signInWithGoogle,
  signOutUser,
} from "@/lib/firebase";
import {
  addWishlistItem,
  createWishlist,
  deleteWishlistItem,
  updateWishlistItem,
  type NewWishlistItemInput,
} from "@/lib/wishlist-store";
import { DiscoverView } from "@/components/DiscoverView";
import { WishlistsView } from "@/components/WishlistsView";
import { QuickAddModal } from "@/components/QuickAddModal";
import type { DiscoveredProduct, Wishlist, WishlistItem } from "@/types/wishlist";

type Tab = "discover" | "wishlists";

export default function HomePage() {
  const [user, setUser] = useState<User | null>(null);
  const [activeTab, setActiveTab] = useState<Tab>("discover");
  const [wishlists, setWishlists] = useState<Wishlist[]>([]);
  const [items, setItems] = useState<WishlistItem[]>([]);
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [authBanner, setAuthBanner] = useState<string | null>(null);
  const [isEmbedded, setIsEmbedded] = useState(false);

  useEffect(() => {
    setIsEmbedded(window.self !== window.top);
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

  async function ensureSignedIn(): Promise<boolean> {
    if (auth.currentUser) return true;
    setAuthBanner(null);
    try {
      const signedInUser = await signInWithGoogle();
      return Boolean(signedInUser);
    } catch (err) {
      const code = (err as { code?: string })?.code || "";
      if (
        code === "auth/popup-blocked" ||
        code === "auth/popup-closed-by-user" ||
        code === "auth/cancelled-popup-request" ||
        code === "auth/unauthorized-domain"
      ) {
        setAuthBanner("Sign-in popup was blocked or closed. Open in a browser tab to sign in.");
      } else {
        setAuthBanner("Could not complete Google Sign-In. Please try again.");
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
    <div className="min-h-screen pb-24 md:pb-12">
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
          </nav>

          <div className="flex items-center gap-2">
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
              <button
                type="button"
                onClick={() => ensureSignedIn()}
                className="rounded-xl bg-zinc-100 px-3.5 py-1.5 text-xs font-semibold text-zinc-900 transition hover:bg-white"
              >
                Sign in with Google
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-6 sm:px-6">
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
            isSignedIn={Boolean(user)}
            onRequireSignIn={ensureSignedIn}
            getIdToken={getIdToken}
            onSaveProduct={handleSaveDiscoveredProduct}
          />
        ) : (
          <WishlistsView
            wishlists={wishlists}
            items={items}
            isSignedIn={Boolean(user)}
            onSignIn={() => ensureSignedIn()}
            onCreateList={handleCreateList}
            onUpdateItem={updateWishlistItem}
            onDeleteItem={deleteWishlistItem}
            onOpenDiscover={() => setActiveTab("discover")}
          />
        )}
      </main>

      {/* Mobile bottom navigation */}
      <nav className="fixed inset-x-0 bottom-0 z-40 flex items-center justify-around border-t border-zinc-800 bg-[#0b0d12]/95 px-2 py-2 backdrop-blur-md md:hidden">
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
          onClick={async () => {
            if (await ensureSignedIn()) setQuickAddOpen(true);
          }}
          className="flex flex-col items-center justify-center rounded-2xl bg-indigo-600 px-5 py-2 text-white shadow-lg shadow-indigo-950/50"
          aria-label="Quick Add"
        >
          <Plus className="h-5 w-5" />
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("wishlists")}
          className={`flex flex-1 flex-col items-center gap-1 rounded-xl py-1.5 text-[11px] font-medium ${
            activeTab === "wishlists" ? "text-indigo-400" : "text-zinc-400"
          }`}
        >
          <BookmarkCheck className="h-5 w-5" />
          <span>Wishlists ({items.length})</span>
        </button>
      </nav>

      <QuickAddModal
        open={quickAddOpen}
        onClose={() => setQuickAddOpen(false)}
        wishlists={wishlists}
        getIdToken={getIdToken}
        onSave={handleQuickAddSave}
      />
    </div>
  );
}
