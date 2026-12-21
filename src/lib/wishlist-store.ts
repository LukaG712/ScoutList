"use client";

import type { ItemPriority, ItemStatus, Wishlist, WishlistItem } from "@/types/wishlist";

const WISHLISTS_KEY = "scoutlist_wishlists_v1";
const ITEMS_KEY = "scoutlist_items_v1";

function generateId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function loadLocalWishlists(): Wishlist[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(WISHLISTS_KEY);
    return raw ? (JSON.parse(raw) as Wishlist[]) : [];
  } catch {
    return [];
  }
}

export function saveLocalWishlists(lists: Wishlist[]): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(WISHLISTS_KEY, JSON.stringify(lists));
}

export function loadLocalItems(): WishlistItem[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(ITEMS_KEY);
    return raw ? (JSON.parse(raw) as WishlistItem[]) : [];
  } catch {
    return [];
  }
}

export function saveLocalItems(items: WishlistItem[]): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(ITEMS_KEY, JSON.stringify(items));
}

export function createLocalWishlist(name: string, icon = "folder"): Wishlist {
  const lists = loadLocalWishlists();
  const next: Wishlist = {
    id: generateId(),
    ownerId: "local",
    name: name.trim().slice(0, 80),
    icon: icon.slice(0, 32),
    createdAt: new Date().toISOString(),
  };
  saveLocalWishlists([...lists, next]);
  return next;
}

export interface NewWishlistItemInput {
  wishlistId: string;
  title: string;
  description: string;
  priceEstimate: string;
  status: ItemStatus;
  priority: ItemPriority;
  url: string;
  imageUrl?: string;
  pros?: string[];
  cons?: string[];
  specs?: string[];
  notes?: string;
  aiGenerated?: boolean;
  sourceQuery?: string;
}

export function addLocalWishlistItem(input: NewWishlistItemInput): WishlistItem {
  const items = loadLocalItems();
  const now = new Date().toISOString();
  const next: WishlistItem = {
    id: generateId(),
    ownerId: "local",
    wishlistId: (input.wishlistId || "default").slice(0, 128),
    title: input.title.trim().slice(0, 160),
    description: (input.description || "").trim().slice(0, 1000),
    priceEstimate: (input.priceEstimate || "").trim().slice(0, 60),
    status: input.status || "researching",
    priority: input.priority || "medium",
    url: (input.url || "").trim().slice(0, 2048),
    imageUrl: (input.imageUrl || "").trim().slice(0, 2048),
    pros: (input.pros || []).slice(0, 8),
    cons: (input.cons || []).slice(0, 8),
    specs: (input.specs || []).slice(0, 10),
    notes: (input.notes || "").trim().slice(0, 2000),
    aiGenerated: Boolean(input.aiGenerated),
    sourceQuery: (input.sourceQuery || "").trim().slice(0, 300),
    createdAt: now,
    updatedAt: now,
  };
  saveLocalItems([next, ...items]);
  return next;
}

export function updateLocalWishlistItem(
  itemId: string,
  updates: Partial<Pick<WishlistItem, "status" | "priority" | "notes" | "wishlistId" | "priceEstimate">>
): WishlistItem[] {
  const items = loadLocalItems();
  const updated = items.map((item) =>
    item.id === itemId
      ? { ...item, ...updates, updatedAt: new Date().toISOString() }
      : item
  );
  saveLocalItems(updated);
  return updated;
}

export function deleteLocalWishlistItem(itemId: string): WishlistItem[] {
  const items = loadLocalItems().filter((item) => item.id !== itemId);
  saveLocalItems(items);
  return items;
}
