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
  supportsVision: boolean,
): OpenAI.Chat.ChatCompletionMessageParam[] {
  return [
    { role: "system", content: systemPrompt },
    ...messages.map((m): OpenAI.Chat.ChatCompletionMessageParam => {
      // Array `content` (image_url + text parts) is only valid on
      // user-role messages in OpenAI's types — assistant messages must be
      // plain strings. Attachments only ever originate from the visitor
      // anyway, so gating on role is both the type-correct and the
      // semantically-correct check. Also defensive on supportsVision: the
      // chain filters non-vision providers (DeepSeek) out of the order
      // entirely for any turn carrying an image, so that branch shouldn't
      // normally run — but if it did, dropping the image is safer than
      // sending a shape the API will reject.
      if (m.role !== "user" || !m.attachments?.length || !supportsVision) {
        return { role: m.role, content: m.content };
      }
      const content: OpenAI.Chat.ChatCompletionContentPart[] =
        m.attachments.map((att) => ({
          type: "image_url",
          image_url: { url: `data:${att.mimeType};base64,${att.data}` },
        }));
      if (m.content) content.push({ type: "text", text: m.content });
      return { role: "user", content };
    }),
  ];
}

type Config = {
  id: ProviderId;
  apiKeyEnv: string;
  baseURL?: string;
  defaultModel: string;
  modelEnv: string;
  supportsVision: boolean;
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
    supportsVision: config.supportsVision,

    async generateWithTools(
      messages: ChatMessage[],
      tools: ToolDefinition[],
      systemPrompt: string,
    ): Promise<GenerateWithToolsResult> {
      const response = await client().chat.completions.create({
        model,
        messages: toMessages(messages, systemPrompt, config.supportsVision),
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
        messages: toMessages(messages, systemPrompt, config.supportsVision),
        stream: true,
      });

      for await (const chunk of stream) {
        const delta = chunk.choices[0]?.delta?.content;
        if (delta) yield delta;
      }
    },
  };
}
