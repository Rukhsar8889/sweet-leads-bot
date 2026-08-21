import { isSerperConfigured, serperSearch } from "./serper";
import type { SearchResult } from "../types";

export interface SearchProvider {
  id: string;
  isConfigured(): boolean;
  search(query: string): Promise<SearchResult[]>;
}

const serperProvider: SearchProvider = {
  id: "serper",
  isConfigured: isSerperConfigured,
  search: serperSearch,
};

/** One entry today (Serper, the user's pick) — additive if a second search
 * provider (e.g. Bing) is wired up later, mirroring the provider-registry
 * pattern in lib/ai/chain.ts. */
const REGISTRY: Record<string, SearchProvider> = {
  serper: serperProvider,
};

export function getSearchProvider(id: string = "serper"): SearchProvider | null {
  const provider = REGISTRY[id];
  if (!provider || !provider.isConfigured()) return null;
  return provider;
}
