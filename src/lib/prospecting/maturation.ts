import { getSearchProvider } from "./search/registry";
import { recordLeadStages } from "./lead-sheet";

export type MatureLeadInput = {
  runId: string;
  businessName: string;
  serviceNiche: string;
  targetLocation?: string;
  leadName: string;
  leadUrl?: string;
  leadDomain?: string;
  leadIndustry?: string;
};

function safeTerm(value: string | undefined, max = 120): string {
  return (value ?? "").replace(/[\r\n\t]/g, " ").trim().slice(0, max);
}

/** Uses public search snippets only; it never accesses accounts or private records. */
export async function researchLeadForMaturation(input: MatureLeadInput) {
  const provider = getSearchProvider();
  if (!provider) {
    const stageTrackingAvailable = await recordLeadStages([{
      runId: input.runId,
      businessName: input.businessName,
      stage: "competitor_research",
      status: "failed",
      leadName: input.leadName,
      leadUrl: input.leadUrl,
      details: "Public-search provider is not configured.",
    }]);
    return { status: "unavailable" as const, runId: input.runId, stageTrackingAvailable, reason: "Public-search provider is not configured." };
  }

  const startedLogged = await recordLeadStages([{
    runId: input.runId,
    businessName: input.businessName,
    stage: "maturation_requested",
    status: "started",
    leadName: input.leadName,
    leadUrl: input.leadUrl,
    details: "Research limited to public business pages and search snippets.",
  }]);

  const lead = safeTerm(input.leadName);
  const niche = safeTerm(input.leadIndustry || input.serviceNiche);
  const location = safeTerm(input.targetLocation);
  const domain = safeTerm(input.leadDomain);
  const queries = [
    ["lead_public_presence", domain ? `site:${domain} ${lead} services about case studies` : `"${lead}" "${niche}" ${location} services`],
    ["competitor_offers", `"${niche}" ${location} competitors services pricing`],
    ["public_market_evidence", `"${lead}" ${location} reviews services case study`],
  ] as const;

  const research = await Promise.all(queries.map(async ([kind, query]) => {
    try {
      const results = await provider.search(query);
      return { kind, query, results: results.slice(0, 5) };
    } catch (error) {
      console.error(`[maturation] ${kind} search failed:`, error);
      return { kind, query, results: [], error: "Search failed; do not infer missing facts." };
    }
  }));

  const resultCount = research.reduce((count, item) => count + item.results.length, 0);
  const researchLogged = await recordLeadStages([{
    runId: input.runId,
    businessName: input.businessName,
    stage: "public_competitor_research",
    status: resultCount ? "completed" : "needs_review",
    leadName: input.leadName,
    leadUrl: input.leadUrl,
    details: `${resultCount} public search results across lead, competitor and market queries.`,
  }]);

  return {
    status: resultCount ? "completed" as const : "needs_review" as const,
    runId: input.runId,
    stageTrackingAvailable: startedLogged && researchLogged,
    evidencePolicy: "Use only the public snippets and linked URLs below. Do not state a fact unless a source supports it. No private competitor records were accessed.",
    requestedOffer: { businessName: input.businessName, serviceNiche: input.serviceNiche },
    lead: { name: input.leadName, url: input.leadUrl, domain: input.leadDomain, industry: input.leadIndustry },
    research,
    scriptRequirements: [
      "Prepare a concise, permission-based call opener and discovery questions.",
      "Compare the lead's publicly evidenced needs with the requester's service and only cite sourced competitor offerings as market context.",
      "Separate verified observations from hypotheses; avoid fabricated results, pricing or criticism of competitors.",
      "Add a low-pressure next step and a brief objection response. Do not send a message or place a call.",
    ],
  };
}
