export type ItemStatus = "researching" | "shortlisted" | "decided" | "purchased";
export type ItemPriority = "high" | "medium" | "low";

export interface Wishlist {
  id: string;
  ownerId: string;
  name: string;
  icon?: string;
  createdAt: string;
}

export interface WishlistItem {
  id: string;
  ownerId: string;
  wishlistId: string;
  title: string;
  description: string;
  priceEstimate: string;
  status: ItemStatus;
  priority: ItemPriority;
  url: string;
  imageUrl?: string;
  pros: string[];
  cons: string[];
  specs: string[];
  notes: string;
  aiGenerated: boolean;
  sourceQuery?: string;
  createdAt: string;
  updatedAt: string;
}

export interface DiscoveredProduct {
  title: string;
  description: string;
  priceEstimate: string;
  url: string;
  pros: string[];
  cons: string[];
  specs: string[];
  bestFor?: string;
}

export interface DiscoverResponse {
  query: string;
  summary: string;
  candidates: DiscoveredProduct[];
  groundingSources: { title: string; uri: string }[];
}
