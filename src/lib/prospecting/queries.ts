import type { BusinessProfile, PlatformId } from "./types";

/** Small synonym expansion so a dropped/vague niche term still turns up
 * results — e.g. "AI automation" also searches "workflow automation" and
 * "process automation". Not exhaustive; extend as real searches come back
 * empty for a given niche. */
const SYNONYMS: Record<string, string[]> = {
  "ai": ["artificial intelligence", "automation"],
  "automation": ["workflow automation", "process automation"],
  "web development": ["web design", "website development"],
  "digital marketing": ["online marketing", "growth marketing"],
  "marketing": ["advertising", "growth"],
  "real estate": ["property", "realty"],
  "software": ["saas", "app development"],
  "consulting": ["advisory", "consultancy"],
};

const BUYER_ROLES = '"Founder" OR "CEO" OR "Owner"';

function quoted(term: string): string {
  return `"${term.trim()}"`;
}

function niceLocation(profile: BusinessProfile): string | undefined {
  const location = profile.targetLocation?.trim();
  if (!location || /^(global|worldwide|anywhere|all countries)$/i.test(location)) {
    return undefined;
  }
  return location;
}

export function buildBooleanQuery(
  platform: PlatformId,
  profile: BusinessProfile,
): string {
  const niche = quoted(profile.serviceNiche);
  const audience = profile.targetAudience ? quoted(profile.targetAudience) : BUYER_ROLES;
  const location = niceLocation(profile);
  const locationClause = location ? ` AND ${quoted(location)}` : "";

  switch (platform) {
    case "linkedin":
      return `site:linkedin.com/in/ OR site:linkedin.com/company/ ${audience} AND ${niche}${locationClause}`;
    case "instagram":
      return `site:instagram.com/ ${audience} AND ${niche}${locationClause}`;
    case "remote_job_boards":
      return `site:weworkremotely.com/ OR site:remoteok.com/ ${niche} AND "Remote"`;
    case "business_directories":
      return `site:yellowpages.com OR site:yelp.com ${audience} AND ${niche}${locationClause}`;
    case "facebook":
      return `site:facebook.com/pages/ ${niche}${locationClause}`;
    case "pinterest":
      return `site:pinterest.com/ ${niche}${locationClause}`;
    case "google_maps":
      return `site:google.com/maps ${audience} AND ${niche}${locationClause}`;
    case "web_presence_gaps":
      return `${audience} ${locationClause} ("no website" OR "website coming soon" OR "website under construction" OR "needs SEO") ${niche}`;
  }
}

export function buildAllQueries(
  profile: BusinessProfile,
): Record<PlatformId, string> {
  const platforms: PlatformId[] = [
    "web_presence_gaps",
    "business_directories",
    "google_maps",
    "linkedin",
  ];
  return Object.fromEntries(
    platforms.map((p) => [p, buildBooleanQuery(p, profile)]),
  ) as Record<PlatformId, string>;
}

/** Zero-results fallback: drop the location to country-level (last
 * comma-separated segment, e.g. "Manchester, UK" -> "UK") and expand the
 * niche into an OR group of known synonyms. Called at most once per
 * platform per prospecting run (see pipeline.ts). */
export function broadenQuery(
  platform: PlatformId,
  profile: BusinessProfile,
): string {
  const broadened: BusinessProfile = { ...profile };

  const location = niceLocation(profile);
  if (location?.includes(",")) {
    broadened.targetLocation = location.split(",").pop()?.trim();
  } else {
    broadened.targetLocation = undefined;
  }

  const nicheKey = profile.serviceNiche.trim().toLowerCase();
  const synonyms = SYNONYMS[nicheKey];
  if (synonyms?.length) {
    const group = [profile.serviceNiche, ...synonyms].map(quoted).join(" OR ");
    return buildBooleanQuery(platform, broadened).replace(
      quoted(profile.serviceNiche),
      `(${group})`,
    );
  }

  return buildBooleanQuery(platform, broadened);
}
