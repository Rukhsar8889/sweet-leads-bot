/**
 * NOT WIRED UP — do not import placeOutboundCall from any live code path.
 *
 * This module exists only to document the intended shape of consented
 * outbound calling once a Twilio account is configured. It deliberately
 * does not place real calls yet.
 *
 * `consentSource` is the whole point of this type: a call target can only
 * come from a lead who already gave their number through the site's own
 * chat widget (capture_lead / book_appointment) — never from a
 * Boolean-search prospect. Fully-automated dialing of numbers found via
 * search results has no prior consent and is illegal per-call under TCPA
 * (and equivalent telemarketing laws elsewhere), regardless of what the
 * call says. Do not widen this type to accept prospecting leads.
 */
export type ConsentedCallTarget = {
  contact: string;
  name?: string;
  consentSource: "capture_lead" | "book_appointment";
};

export function isTwilioConfigured(): boolean {
  return !!(
    process.env.TWILIO_ACCOUNT_SID &&
    process.env.TWILIO_AUTH_TOKEN &&
    process.env.TWILIO_PHONE_NUMBER
  );
}

/**
 * Sketch of the TwiML a real webhook would return — plays the same
 * msedge-tts voice already used by /api/tts, via Twilio's <Play> verb
 * pointed at that route (or a <Connect><Stream> if real-time turn-taking
 * is needed later). Not mounted as a route in this pass.
 *
 *   export function twimlSketch(ttsAudioUrl: string): string {
 *     return `<?xml version="1.0" encoding="UTF-8"?>
 *   <Response><Play>${ttsAudioUrl}</Play></Response>`;
 *   }
 *
 * The real call placement, once Twilio is configured, would look like:
 *
 *   const twilioClient = twilio(
 *     process.env.TWILIO_ACCOUNT_SID,
 *     process.env.TWILIO_AUTH_TOKEN,
 *   );
 *   await twilioClient.calls.create({
 *     to: target.contact,
 *     from: process.env.TWILIO_PHONE_NUMBER,
 *     url: `${originUrl}/api/voice/twiml`, // webhook returning twimlSketch()
 *   });
 */
export async function placeOutboundCall(
  // eslint-disable-next-line @typescript-eslint/no-unused-vars -- kept for the real signature once this is wired up
  target: ConsentedCallTarget,
): Promise<never> {
  throw new Error(
    "Outbound calling is not implemented yet — configure Twilio and wire up an /api/voice/twiml webhook before calling this.",
  );
}
