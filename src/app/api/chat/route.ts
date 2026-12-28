import type { NextRequest } from "next/server";
import { runChain, runStreamChain, AllProvidersFailedError } from "@/lib/ai/chain";
import { TOOLS } from "@/lib/ai/tools";
import { buildSystemPrompt, type LocaleContext } from "@/lib/ai/system-prompt";
import { validateChatRequest, checkRateLimit } from "@/lib/ai/guardrails";
import { executeToolCalls } from "@/lib/crm/handlers";
import { recordLeadStages } from "@/lib/prospecting/lead-sheet";
import type { ChatMessage, ToolCall, ToolResult } from "@/lib/ai/types";
import {
  logChatCompletion,
  logBotUser,
} from "@/lib/google-sheets";

export const runtime = "nodejs";
// Vercel's default serverless function timeout (10s on Hobby) is too short
// for the fallback chain — a tool-call turn can involve two full model
// calls plus up to 3 failed-provider attempts before succeeding. Requires
// a paid plan for >10s on Hobby; adjust down if staying on Hobby is a
// hard requirement.
export const maxDuration = 60;

function sseEvent(data: unknown): string {
  return `data: ${JSON.stringify(data)}\n\n`;
}

function summarizeToolResults(results: ToolResult[]): string {
  return results
    .map((r) => `[${r.name} result: ${JSON.stringify(r.result)}]`)
    .join(" ");
}

/** Splits already-complete text into small chunks so the client still gets
 * an incremental `text` event stream (for a consistent typing/speaking
 * indicator) without paying for a second, redundant LLM call in the common
 * case where no tool was invoked. */
function* chunkWords(text: string): Generator<string> {
  const words = text.split(/(\s+)/);
  const CHUNK_SIZE = 4;
  for (let i = 0; i < words.length; i += CHUNK_SIZE) {
    yield words.slice(i, i + CHUNK_SIZE).join("");
  }
}

function asStr(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

/**
 * Sheet logging is best-effort analytics, never allowed to affect the chat
 * response — google-sheets.ts's appendToSheet already swallows write
 * failures internally, but this catches anything else (a bad argument
 * shape, etc.) so a logging bug can never surface in the SSE stream.
 */
function logSafely(label: string, fn: () => Promise<void>) {
  fn().catch((error) => {
    console.error(`[sheets] ${label} failed:`, error);
  });
}

/** Fires chat analytics and business registration logs for one completed turn. Lead persistence is handled by the CRM tool handler. */
function logTurn(
  sessionId: string,
  userMessage: string,
  aiResponse: string,
  selectedModel: string,
  toolCalls: ToolCall[],
  toolResults: ToolResult[] = [],
) {
  logSafely("logChatCompletion", () =>
    logChatCompletion(sessionId, userMessage, aiResponse, selectedModel),
  );

  for (const call of toolCalls) {
    if (call.name === "register_business") {
      const a = call.arguments;
      logSafely("logBotUser", () =>
        logBotUser(
          asStr(a.userId) || sessionId,
          asStr(a.businessName),
          asStr(a.serviceNiche),
          asStr(a.domain),
        ),
      );
    }

    if (call.name === "mature_lead") {
      const result = toolResults.find((item) => item.toolCallId === call.id)?.result;
      if (result && typeof result === "object") {
        const value = result as Record<string, unknown>;
        if (value.status === "completed" || value.status === "needs_review") {
          logSafely("recordMatureLeadScript", async () => {
            await recordLeadStages([{
              runId: typeof value.runId === "string" ? value.runId : "",
              businessName: asStr(call.arguments.businessName),
              stage: "call_script_prepared",
              status: value.status === "completed" ? "completed" : "needs_review",
              leadName: asStr(call.arguments.leadName),
              leadUrl: asStr(call.arguments.leadUrl),
              details: aiResponse.slice(0, 3000),
            }]);
          });
        }
      }
    }
  }
}

export async function POST(req: NextRequest) {
  const ip = req.headers.get("x-forwarded-for") ?? "local";
  if (!checkRateLimit(ip)) {
    return new Response("Too many requests, please slow down.", {
      status: 429,
    });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return new Response("Invalid JSON body", { status: 400 });
  }

  const validated = validateChatRequest(body);
  if (!validated.ok) {
    return new Response(validated.error, { status: 400 });
  }
  const messages: ChatMessage[] = validated.messages;
  // DeepSeek's chat model has no vision support — when any message in this
  // turn carries an image, the chain is restricted to providers that can
  // actually see it, for both the tool-decision call and the follow-up.
  const requireVision = messages.some((m) => (m.attachments?.length ?? 0) > 0);

  // Client-supplied conversation id, for correlating rows in the ChatLogs
  // tab across turns; falls back to a fresh id for callers that don't send
  // one so logging never breaks.
  const rawSessionId = (body as { sessionId?: unknown })?.sessionId;
  const sessionId = typeof rawSessionId === "string" && rawSessionId.trim()
    ? rawSessionId.trim()
    : crypto.randomUUID();
  const userMessage = messages[messages.length - 1].content;

  // Client-detected locale (IP geolocation + the visitor's own language
  // choice from the greeting prompt) — loosely validated since it only
  // ever flows into prompt text, never executed or persisted verbatim.
  const rawLocale = (body as { locale?: unknown })?.locale;
  const locale: LocaleContext | null =
    rawLocale && typeof rawLocale === "object"
      ? {
          country:
            typeof (rawLocale as Record<string, unknown>).country === "string"
              ? (rawLocale as Record<string, string>).country
              : undefined,
          languageName:
            typeof (rawLocale as Record<string, unknown>).languageName === "string"
              ? (rawLocale as Record<string, string>).languageName
              : undefined,
        }
      : null;
  const systemPrompt = buildSystemPrompt(locale);

  const encoder = new TextEncoder();

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (data: unknown) =>
        controller.enqueue(encoder.encode(sseEvent(data)));

      try {
        const { result: decision, provider: decisionProvider } =
          await runChain(
            (p) => p.generateWithTools(messages, TOOLS, systemPrompt),
            { requireVision },
          );

        send({ type: "provider", provider: decisionProvider });

        if (decision.toolCalls.length === 0) {
          const text =
            decision.text ||
            "Sorry, could you say that again? I didn't catch a clear answer.";
          for (const chunk of chunkWords(text)) {
            send({ type: "text", delta: chunk });
          }
          send({ type: "done" });
          logTurn(sessionId, userMessage, text, decisionProvider, []);
          return;
        }

        const results = await executeToolCalls(decision.toolCalls);
        for (const result of results) {
          send({ type: "tool_call", name: result.name, result: result.result });
        }

        // Tool context is injected via the system prompt, not as a fake
        // trailing "assistant" message in the history — some providers
        // (Gemini) reject a generateContent call whose conversation ends on
        // a model turn ("Requests ending with a model turn are not
        // supported"), and semantically this is system context, not
        // something either party said.
        const followupSystemPrompt = `${systemPrompt}\n\nYou just executed: ${summarizeToolResults(results)}. Acknowledge this naturally to the visitor — don't repeat the raw data structure.`;

        const { stream: textStream, provider: textProvider } =
          await runStreamChain(
            (p) => p.streamText(messages, followupSystemPrompt),
            { requireVision },
          );

        if (textProvider !== decisionProvider) {
          send({ type: "provider", provider: textProvider });
        }

        let fullResponse = "";
        for await (const delta of textStream) {
          fullResponse += delta;
          send({ type: "text", delta });
        }

        send({ type: "done" });
        logTurn(
          sessionId,
          userMessage,
          fullResponse,
          textProvider,
          decision.toolCalls,
          results,
        );
      } catch (error) {
        if (error instanceof AllProvidersFailedError) {
          console.error(
            "All AI providers failed:",
            error.attempts.map((a) => `${a.provider}: ${a.error}`),
          );
          send({
            type: "text",
            delta:
              "I'm having trouble connecting right now — please try again in a moment, or leave your contact info and we'll follow up.",
          });
        } else {
          console.error("Chat route error:", error);
          send({
            type: "text",
            delta: "Something went wrong on my end. Please try again.",
          });
        }
        send({ type: "done" });
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
    },
  });
}
