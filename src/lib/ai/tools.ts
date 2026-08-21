import type { ToolDefinition } from "./types";

/**
 * Only side-effecting actions are modeled as tools. FAQ answers, product
 * questions, etc. are just ordinary text replies — wrapping them in a tool
 * call would add a round-trip with no benefit.
 */
export const TOOLS: ToolDefinition[] = [
  {
    name: "capture_lead",
    description:
      "Record a sales lead's contact details and what they're interested in. Call this as soon as the visitor shares enough information to follow up with them — don't wait until the end of the conversation.",
    parameters: {
      type: "object",
      properties: {
        name: { type: "string", description: "The lead's name." },
        email: { type: "string", description: "The lead's email address, if given." },
        phone: { type: "string", description: "The lead's phone number, if given." },
        company: {
          type: "string",
          description: "The company or business the lead represents, if mentioned.",
        },
        contact: {
          type: "string",
          description:
            "Email address or phone number to reach them at. Only needed if neither email nor phone was captured separately.",
        },
        interest: {
          type: "string",
          description:
            "A short summary of what they're interested in or their use case.",
        },
      },
      required: ["interest"],
    },
  },
  {
    name: "register_business",
    description:
      "Record that a visitor represents a business that wants to use this product for their own company. Call this once you know their business name, even if other details are still missing — and again each time you learn a new field. Collect the fields one at a time through natural conversation (business name, then niche, then who they're targeting, then location, then a contact email), never as a form dump.",
    parameters: {
      type: "object",
      properties: {
        userId: {
          type: "string",
          description:
            "An identifier for this visitor, e.g. their email address. Omit if unknown.",
        },
        businessName: { type: "string", description: "The name of their business." },
        serviceNiche: {
          type: "string",
          description: "The industry or service niche their business operates in.",
        },
        domain: {
          type: "string",
          description: "Their business's website domain, if known.",
        },
        targetAudience: {
          type: "string",
          description:
            "Who they want as customers/leads, e.g. 'Founders and CEOs of small e-commerce stores'.",
        },
        targetLocation: {
          type: "string",
          description:
            "The geography or work model they're targeting, e.g. 'London', 'Abu Dhabi', or 'Remote'.",
        },
        contactEmail: {
          type: "string",
          description:
            "The business owner's email address — used to send them their prospect list once it's ready.",
        },
        contactPhone: {
          type: "string",
          description: "The business owner's phone number, if given.",
        },
      },
      required: ["businessName"],
    },
  },
  {
    name: "start_outreach",
    description:
      "Send introductory outreach messages (email and/or WhatsApp) to the prospects already found for this business. Only call this after the business owner has given clear, explicit, affirmative confirmation in their own words (e.g. 'yes, send it', 'go ahead') — never infer consent from silence, a vague 'ok', or them simply moving on to another topic. If they haven't been asked yet, ask a direct yes/no question first and wait for their reply before calling this.",
    parameters: {
      type: "object",
      properties: {
        businessName: {
          type: "string",
          description: "The business whose prospect list to send outreach to.",
        },
        channels: {
          type: "array",
          items: { type: "string", enum: ["email", "whatsapp"] },
          description: "Which channels to use. Defaults to email if omitted.",
        },
      },
      required: ["businessName"],
    },
  },
  {
    name: "book_appointment",
    description:
      "Schedule a follow-up call or demo once the visitor has agreed to a time.",
    parameters: {
      type: "object",
      properties: {
        name: { type: "string", description: "The lead's name." },
        contact: {
          type: "string",
          description: "Email address or phone number to confirm the booking.",
        },
        preferredTime: {
          type: "string",
          description:
            "The time the visitor proposed, in their own words (e.g. 'Thursday afternoon', '3pm EST tomorrow').",
        },
      },
      required: ["contact", "preferredTime"],
    },
  },
  // No "place_call" tool here on purpose: outbound calling only ever makes
  // sense for leads who already gave consent through capture_lead/
  // book_appointment (see lib/calling/twilio-stub.ts), and there's no
  // Twilio account configured yet to actually place a call. Add it once
  // that's wired up — don't expose a tool the model can't back with a
  // real integration.
];
