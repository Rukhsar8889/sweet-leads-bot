import type { PlatformId, Prospect, SearchResult } from "./types";

const IGNORED_PATH_SEGMENTS = ["/login", "/help", "/about", "/legal", "/privacy"];

export function filterRelevant(
  results: Array<SearchResult & { platform: PlatformId; matchedQuery: string }>,
): typeof results {
  return results.filter((r) => {
    if (!r.title.trim()) return false;
    const lower = r.link.toLowerCase();
    return !IGNORED_PATH_SEGMENTS.some((segment) => lower.includes(segment));
  });
}

export function dedupeByUrl(
  results: Array<SearchResult & { platform: PlatformId; matchedQuery: string }>,
): Prospect[] {
  const seen = new Set<string>();
  const prospects: Prospect[] = [];
  const discoveredAt = new Date().toISOString();

  for (const r of results) {
    const key = r.link.trim().toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    prospects.push({
      platform: r.platform,
      title: r.title,
      url: r.link,
      snippet: r.snippet,
      matchedQuery: r.matchedQuery,
      discoveredAt,
    });
  }

  return prospects;
}
