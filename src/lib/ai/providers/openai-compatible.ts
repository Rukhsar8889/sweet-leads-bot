import OpenAI from "openai";
import type {
  AiProvider,
  ChatMessage,
  GenerateWithToolsResult,
  ProviderId,
  ToolCall,
  ToolDefinition,
} from "../types";

function toTools(tools: ToolDefinition[]): OpenAI.Chat.ChatCompletionTool[] {
  return tools.map((tool) => ({
    type: "function",
    function: {
      name: tool.name,
      description: tool.description,
      parameters: tool.parameters,
    },
  }));
}

function toMessages(
  messages: ChatMessage[],
  systemPrompt: string,
): OpenAI.Chat.ChatCompletionMessageParam[] {
  return [
    { role: "system", content: systemPrompt },
    ...messages.map((m) => ({ role: m.role, content: m.content })),
  ];
}

type Config = {
  id: ProviderId;
  apiKeyEnv: string;
  baseURL?: string;
  defaultModel: string;
  modelEnv: string;
};

/**
 * Factory for any provider that speaks the OpenAI chat-completions wire
 * format — OpenAI itself, DeepSeek, and most other "OpenAI-compatible"
 * APIs — so the request/response shaping isn't duplicated per provider.
 */
export function createOpenAiCompatibleProvider(config: Config): AiProvider {
  const model = process.env[config.modelEnv] || config.defaultModel;

  function client() {
    const apiKey = process.env[config.apiKeyEnv];
    if (!apiKey) throw new Error(`${config.apiKeyEnv} is not set`);
    return new OpenAI({ apiKey, baseURL: config.baseURL });
  }

  return {
    id: config.id,

    async generateWithTools(
      messages: ChatMessage[],
      tools: ToolDefinition[],
      systemPrompt: string,
    ): Promise<GenerateWithToolsResult> {
      const response = await client().chat.completions.create({
        model,
        messages: toMessages(messages, systemPrompt),
        tools: toTools(tools),
      });

      const message = response.choices[0]?.message;
      const text = message?.content ?? "";
      const toolCalls: ToolCall[] = (message?.tool_calls ?? [])
        .filter((call) => call.type === "function")
        .map((call) => ({
          id: call.id,
          name: call.function.name,
          arguments: JSON.parse(call.function.arguments || "{}"),
        }));

      return { text, toolCalls };
    },

    async *streamText(messages: ChatMessage[], systemPrompt: string) {
      const stream = await client().chat.completions.create({
        model,
        messages: toMessages(messages, systemPrompt),
        stream: true,
      });

      for await (const chunk of stream) {
        const delta = chunk.choices[0]?.delta?.content;
        if (delta) yield delta;
      }
    },
  };
}
