function asString(value: unknown): string | undefined {
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
}

export type BusinessProfileArgs = {
  userId?: string;
  businessName?: string;
  serviceNiche?: string;
  domain?: string;
  targetAudience?: string;
  targetLocation?: string;
  contactEmail?: string;
  contactPhone?: string;
};

export function normalizeBusinessProfileArgs(
  args: Record<string, unknown>,
): BusinessProfileArgs {
  return {
    userId: asString(args.userId),
    businessName: asString(args.businessName),
    serviceNiche: asString(args.serviceNiche),
    domain: asString(args.domain),
    targetAudience: asString(args.targetAudience),
    targetLocation: asString(args.targetLocation),
    contactEmail: asString(args.contactEmail),
    contactPhone: asString(args.contactPhone),
  };
}

/** True once there's enough to both search for prospects (a niche plus
 * either a buyer persona or a location to narrow by) and deliver the
 * results somewhere (a contact email). Gates the auto prospecting trigger
 * in lib/prospecting/trigger.ts. */
export function isDiscoveryComplete(profile: BusinessProfileArgs): boolean {
  return !!(
    profile.businessName &&
    profile.serviceNiche &&
    (profile.targetAudience || profile.targetLocation) &&
    profile.contactEmail
  );
}
