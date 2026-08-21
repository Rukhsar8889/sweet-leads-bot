import { withRetry } from "@/lib/net/retry";

export function isWhatsAppConfigured(): boolean {
  return !!(
    process.env.WHATSAPP_ACCESS_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID
  );
}

/** Sends a WhatsApp Business Cloud API template message. First-contact
 * business-initiated messages MUST use a pre-approved Message Template —
 * WhatsApp's Business Messaging Policy rejects (and can suspend the
 * number for) free-form text sent to someone who hasn't messaged first.
 * The template itself is configured in Meta's UI; only its name/language
 * are referenced here. */
export async function sendWhatsAppTemplateMessage(
  to: string,
  params: string[],
): Promise<{ messageId: string } | null> {
  const token = process.env.WHATSAPP_ACCESS_TOKEN;
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID;
  const templateName = process.env.WHATSAPP_TEMPLATE_NAME;
  if (!token || !phoneNumberId || !templateName) return null;

  const language = process.env.WHATSAPP_TEMPLATE_LANG || "en_US";

  const response = await withRetry(
    () =>
      fetch(`https://graph.facebook.com/v20.0/${phoneNumberId}/messages`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          messaging_product: "whatsapp",
          to,
          type: "template",
          template: {
            name: templateName,
            language: { code: language },
            components: params.length
              ? [
                  {
                    type: "body",
                    parameters: params.map((text) => ({ type: "text", text })),
                  },
                ]
              : undefined,
          },
        }),
      }),
    { attempts: 2 },
  );

  if (!response.ok) {
    throw new Error(`WhatsApp send failed (${response.status})`);
  }

  const data = (await response.json()) as {
    messages?: Array<{ id: string }>;
  };
  const messageId = data.messages?.[0]?.id;
  return messageId ? { messageId } : null;
}
