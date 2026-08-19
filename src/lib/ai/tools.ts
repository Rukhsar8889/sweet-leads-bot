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
        contact: {
          type: "string",
          description: "Email address or phone number to reach them at.",
        },
        interest: {
          type: "string",
          description:
            "A short summary of what they're interested in or their use case.",
        },
      },
      required: ["contact", "interest"],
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
];
