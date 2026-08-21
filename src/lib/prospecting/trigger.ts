import { isDiscoveryComplete, type BusinessProfileArgs } from "@/lib/crm/business-profile";
import { isSheetsConfigured } from "@/lib/crm/sheets";
import { appendProspectRows } from "@/lib/google-sheets";
import { isResendConfigured, sendEmail } from "@/lib/email/resend";
import { buildProspectSummaryEmail } from "@/lib/email/templates";
import { runProspectingPipeline } from "./pipeline";

/** Fired (fire-and-forget) once a register_business tool call completes a
 * full Phase-1 discovery profile. Only ever searches + emails the business
 * owner their own lead sheet — never contacts a third party, so it's safe
 * to run without any confirmation step (contrast with start_outreach). */
export async function maybeRunProspecting(profile: BusinessProfileArgs): Promise<void> {
  if (!isDiscoveryComplete(profile)) return;
  if (!profile.businessName || !profile.serviceNiche || !profile.contactEmail) return;

  const { prospects, searchProviderConfigured } = await runProspectingPipeline({
    serviceNiche: profile.serviceNiche,
    targetAudience: profile.targetAudience,
    targetLocation: profile.targetLocation,
  });

  if (!searchProviderConfigured) {
    console.warn("[prospecting] no search provider configured — skipping auto-run for", profile.businessName);
    return;
  }

  if (prospects.length > 0 && isSheetsConfigured()) {
    await appendProspectRows(profile.businessName, prospects);
  }

  if (isResendConfigured()) {
    const { subject, html } = buildProspectSummaryEmail(profile.businessName, prospects);
    await sendEmail({ to: profile.contactEmail, subject, html });
  }
}
