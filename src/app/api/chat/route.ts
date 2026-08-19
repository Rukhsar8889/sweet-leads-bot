import type { NextRequest } from "next/server";
import { runChain, runStreamChain, AllProvidersFailedError } from "@/lib/ai/chain";
import { TOOLS } from "@/lib/ai/tools";
import { SYSTEM_PROMPT } from "@/lib/ai/system-prompt";
import { validateChatRequest, checkRateLimit } from "@/lib/ai/guardrails";
import { executeToolCalls } from "@/lib/crm/handlers";
import type { ChatMessage, ToolResult } from "@/lib/ai/types";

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

  const encoder = new TextEncoder();

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (data: unknown) =>
        controller.enqueue(encoder.encode(sseEvent(data)));

      try {
        const { result: decision, provider: decisionProvider } =
          await runChain((p) =>
            p.generateWithTools(messages, TOOLS, SYSTEM_PROMPT),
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
        const followupSystemPrompt = `${SYSTEM_PROMPT}\n\nYou just executed: ${summarizeToolResults(results)}. Acknowledge this naturally to the visitor — don't repeat the raw data structure.`;

        const { stream: textStream, provider: textProvider } =
          await runStreamChain((p) =>
            p.streamText(messages, followupSystemPrompt),
          );

        if (textProvider !== decisionProvider) {
          send({ type: "provider", provider: textProvider });
        }

        for await (const delta of textStream) {
          send({ type: "text", delta });
        }

        send({ type: "done" });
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
