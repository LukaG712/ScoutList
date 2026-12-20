"use client";

import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  updateDoc,
} from "firebase/firestore";
import { auth, db, handleFirestoreError, OperationType } from "@/lib/firebase";
import type { ItemPriority, ItemStatus, WishlistItem } from "@/types/wishlist";

export async function createWishlist(name: string, icon = "folder") {
  const user = auth.currentUser;
  if (!user) throw new Error("Sign in required");

  const payload = {
    ownerId: user.uid,
    name: name.trim().slice(0, 80),
    icon: icon.slice(0, 32),
    createdAt: new Date().toISOString(),
  };

  try {
    const ref = await addDoc(collection(db, "wishlists"), payload);
    return ref.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, "wishlists");
  }
}

export async function removeWishlist(wishlistId: string) {
  try {
    await deleteDoc(doc(db, "wishlists", wishlistId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `wishlists/${wishlistId}`);
  }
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

export async function addWishlistItem(input: NewWishlistItemInput) {
  const user = auth.currentUser;
  if (!user) throw new Error("Sign in required");

  const now = new Date().toISOString();
  const payload = {
    ownerId: user.uid,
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

  try {
    const ref = await addDoc(collection(db, "wishlistItems"), payload);
    return ref.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, "wishlistItems");
  }
}

export async function updateWishlistItem(
  itemId: string,
  updates: Partial<Pick<WishlistItem, "status" | "priority" | "notes" | "wishlistId" | "priceEstimate">>
) {
  const payload = {
    ...updates,
    updatedAt: new Date().toISOString(),
  };
  try {
    await updateDoc(doc(db, "wishlistItems", itemId), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `wishlistItems/${itemId}`);
  }
}

export async function deleteWishlistItem(itemId: string) {
  try {
    await deleteDoc(doc(db, "wishlistItems", itemId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `wishlistItems/${itemId}`);
  }
}
