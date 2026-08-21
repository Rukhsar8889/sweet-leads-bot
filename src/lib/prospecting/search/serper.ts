import { withRetry } from "@/lib/net/retry";
import type { SearchResult } from "../types";

type SerperOrganicResult = {
  title?: string;
  link?: string;
  snippet?: string;
};

export function isSerperConfigured(): boolean {
  return !!process.env.SERPER_API_KEY;
}

/** Runs a Boolean `site:` query through Serper.dev's Google-results API.
 * Returns public search-result snippets — not scraped page content — since
 * LinkedIn/Instagram/Facebook all prohibit direct scraping in their ToS. */
export async function serperSearch(
  query: string,
  num = 10,
): Promise<SearchResult[]> {
  const apiKey = process.env.SERPER_API_KEY;
  if (!apiKey) return [];

  const response = await withRetry(() =>
    fetch("https://google.serper.dev/search", {
      method: "POST",
      headers: {
        "X-API-KEY": apiKey,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ q: query, num }),
    }),
  );

  if (!response.ok) {
    throw new Error(`Serper search failed (${response.status})`);
  }

  const data = (await response.json()) as { organic?: SerperOrganicResult[] };
  return (data.organic ?? [])
    .filter(
      (r): r is SerperOrganicResult & { title: string; link: string } =>
        !!(r.title && r.link),
    )
    .map((r) => ({
      title: r.title,
      link: r.link,
      snippet: r.snippet ?? "",
    }));
}
