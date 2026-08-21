import { GoogleGenerativeAI, type Content, type Part } from "@google/generative-ai";
import type {
  AiProvider,
  ChatMessage,
  GenerateWithToolsResult,
  ToolCall,
  ToolDefinition,
} from "../types";

// gemini-3.6-flash has *mandatory* thinking (~150-180 thinking tokens even
// for "say hi in one sentence", and thinkingConfig.thinkingBudget: 0 is
// rejected outright) — the wrong tradeoff for voice latency. flash-lite
// measured 1.3s with zero thinking tokens for the same prompt.
const MODEL = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";

function client() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error("GEMINI_API_KEY is not set");
  return new GoogleGenerativeAI(apiKey);
}

// Our canonical ToolDefinition is already JSON-Schema-shaped, and Gemini's
// SchemaType enum values are the same lowercase strings ("object", "string",
// ...), so this is a structural pass-through rather than a real conversion.
function toGeminiTools(tools: ToolDefinition[]) {
  return [
    {
      functionDeclarations: tools.map((tool) => ({
        name: tool.name,
        description: tool.description,
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        parameters: tool.parameters as any,
      })),
    },
  ];
}

function toGeminiContent(message: ChatMessage): Content {
  const parts: Part[] = (message.attachments ?? []).map((att) => ({
    inlineData: { mimeType: att.mimeType, data: att.data },
  }));
  if (message.content) parts.push({ text: message.content });
  return {
    role: message.role === "assistant" ? "model" : "user",
    parts,
  };
}

// flash-lite showed no thinking tokens in testing, but thinkingLevel: LOW
// is a supported (unlike thinkingBudget: 0, which 3.6-flash rejected with
// 400) belt-and-suspenders cap in case a future/heavier prompt triggers it.
// This SDK's GenerationConfig type predates thinkingConfig; the REST API
// accepts it regardless, hence the cast.
const LOW_THINKING_CONFIG = {
  thinkingConfig: { thinkingLevel: "LOW" },
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
} as any;

export const geminiProvider: AiProvider = {
  id: "gemini",
  supportsVision: true,

  async generateWithTools(
    messages: ChatMessage[],
    tools: ToolDefinition[],
    systemPrompt: string,
  ): Promise<GenerateWithToolsResult> {
    const model = client().getGenerativeModel({
      model: MODEL,
      systemInstruction: systemPrompt,
      tools: toGeminiTools(tools),
      generationConfig: LOW_THINKING_CONFIG,
    });

    const result = await model.generateContent({
      contents: messages.map(toGeminiContent),
    });

    const response = result.response;
    const text = response.text();
    const calls = response.functionCalls() ?? [];
    const toolCalls: ToolCall[] = calls.map((call, index) => ({
      id: `gemini-${index}-${call.name}`,
      name: call.name,
      arguments: call.args as Record<string, unknown>,
    }));

    return { text, toolCalls };
  },

  async *streamText(messages: ChatMessage[], systemPrompt: string) {
    const model = client().getGenerativeModel({
      model: MODEL,
      systemInstruction: systemPrompt,
      generationConfig: LOW_THINKING_CONFIG,
    });

    const result = await model.generateContentStream({
      contents: messages.map(toGeminiContent),
    });

    for await (const chunk of result.stream) {
      const text = chunk.text();
      if (text) yield text;
    }
  },
};
