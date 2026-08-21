import { buildAllQueries, broadenQuery } from "./queries";
import { getSearchProvider } from "./search/registry";
import { dedupeByUrl, filterRelevant } from "./aggregate";
import type { BusinessProfile, PlatformId, Prospect, SearchResult } from "./types";

export type ProspectingResult = {
  prospects: Prospect[];
  searchProviderConfigured: boolean;
};

/** Runs the Boolean-search prospecting sweep across all supported
 * platforms. At most 2 queries per platform (the initial query, plus one
 * broadened retry only if the first came back empty) — bounds a single run
 * to <=12 search calls, comfortably inside a serverless function's
 * duration budget with no queue infrastructure involved. */
export async function runProspectingPipeline(
  profile: BusinessProfile,
): Promise<ProspectingResult> {
  const provider = getSearchProvider();
  if (!provider) {
    return { prospects: [], searchProviderConfigured: false };
  }

  const queries = buildAllQueries(profile);
  const platforms = Object.keys(queries) as PlatformId[];

  const perPlatformResults = await Promise.all(
    platforms.map(async (platform) => {
      const query = queries[platform];
      let results: SearchResult[] = [];
      let matchedQuery = query;

      try {
        results = await provider.search(query);
      } catch (error) {
        console.error(`[prospecting] search failed for ${platform}:`, error);
      }

      if (results.length === 0) {
        const broadened = broadenQuery(platform, profile);
        matchedQuery = broadened;
        try {
          results = await provider.search(broadened);
        } catch (error) {
          console.error(`[prospecting] broadened search failed for ${platform}:`, error);
        }
      }

      return results.map((r) => ({ ...r, platform, matchedQuery }));
    }),
  );

  const prospects = dedupeByUrl(filterRelevant(perPlatformResults.flat()));

  return { prospects, searchProviderConfigured: true };
}
