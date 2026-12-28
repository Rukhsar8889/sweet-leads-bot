export type PlatformId =
  | "linkedin"
  | "instagram"
  | "remote_job_boards"
  | "business_directories"
  | "facebook"
  | "pinterest"
  | "google_maps"
  | "web_presence_gaps";

export type BusinessProfile = {
  serviceNiche: string;
  targetAudience?: string;
  targetLocation?: string;
};

export type SearchResult = {
  title: string;
  link: string;
  snippet: string;
};

export type Prospect = {
  platform: PlatformId;
  title: string;
  url: string;
  snippet: string;
  matchedQuery: string;
  discoveredAt: string;
};
