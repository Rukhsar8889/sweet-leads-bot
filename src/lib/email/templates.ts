import type { Prospect } from "../prospecting/types";

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

export function buildProspectSummaryEmail(
  businessName: string,
  prospects: Prospect[],
): { subject: string; html: string } {
  const rows = prospects
    .map(
      (p) => `
        <tr>
          <td style="padding:8px;border-bottom:1px solid #27272a;">${escapeHtml(p.platform)}</td>
          <td style="padding:8px;border-bottom:1px solid #27272a;">${escapeHtml(p.title)}</td>
          <td style="padding:8px;border-bottom:1px solid #27272a;"><a href="${p.url}">${escapeHtml(p.url)}</a></td>
        </tr>`,
    )
    .join("");

  const html = `
    <div style="font-family:sans-serif;color:#111;">
      <h2>Your prospect list is ready</h2>
      <p>We found ${prospects.length} potential lead${prospects.length === 1 ? "" : "s"} for <strong>${escapeHtml(businessName)}</strong>.</p>
      <table style="border-collapse:collapse;width:100%;">
        <thead>
          <tr>
            <th style="text-align:left;padding:8px;">Platform</th>
            <th style="text-align:left;padding:8px;">Name / Title</th>
            <th style="text-align:left;padding:8px;">Link</th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>
      <p style="margin-top:16px;color:#666;">Reply in the chat widget and say the word when you're ready to have us reach out to them.</p>
    </div>`;

  return {
    subject: `${prospects.length} prospects found for ${businessName}`,
    html,
  };
}

export function buildLeadSheetDeliveryEmail(
  businessName: string,
  count: number,
  filename: string,
  spreadsheetUrl?: string,
): { subject: string; html: string } {
  const delivery = spreadsheetUrl
    ? `<p><a href="${escapeHtml(spreadsheetUrl)}">Open your Google Sheets lead list</a></p>`
    : `<p>The XLSX lead sheet is attached to this email.</p>`;
  return {
    subject: `Your ${count} public prospect leads for ${businessName}`,
    html: `<div style="font-family:sans-serif;color:#111;max-width:680px;margin:auto">
      <h2>Your prospect spreadsheet is ready</h2>
      <p>Your public-search lead sheet for <strong>${escapeHtml(businessName)}</strong> contains ${count} results.</p>
      ${delivery}
      <p>Each result is unverified. Review the business identity, official website, contact details, and fit before outreach. The sheet includes source URLs and the search evidence used.</p>
      <p>No prospects were contacted. Reply in the bot to mature a lead for a public competitor and market comparison with a call script.</p>
      ${spreadsheetUrl ? "" : `<p style="color:#666">Attachment: ${escapeHtml(filename)}</p>`}
    </div>`,
  };
}

export function buildOutreachPitchEmail(
  businessName: string,
  prospect: Prospect,
): { subject: string; html: string } {
  const html = `
    <div style="font-family:sans-serif;color:#111;">
      <p>Hi${prospect.title ? ` ${escapeHtml(prospect.title.split(" ")[0])}` : ""},</p>
      <p>I came across your profile and thought you might be a great fit for what <strong>${escapeHtml(businessName)}</strong> offers.</p>
      <p>Would you be open to a quick chat about it?</p>
    </div>`;

  return {
    subject: `A quick idea from ${businessName}`,
    html,
  };
}
