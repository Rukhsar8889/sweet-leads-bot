import Anthropic from "@anthropic-ai/sdk";
import type {
  AiProvider,
  ChatMessage,
  GenerateWithToolsResult,
  ToolCall,
  ToolDefinition,
} from "../types";

const MODEL = process.env.CLAUDE_MODEL || "claude-sonnet-5";

function client() {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) throw new Error("ANTHROPIC_API_KEY is not set");
  return new Anthropic({ apiKey });
}

function toAnthropicTools(tools: ToolDefinition[]) {
  return tools.map((tool) => ({
    name: tool.name,
    description: tool.description,
    input_schema: tool.parameters,
  }));
}

function toAnthropicMessages(
  messages: ChatMessage[],
): Anthropic.MessageParam[] {
  return messages.map((m) => {
    if (!m.attachments?.length) {
      return { role: m.role, content: m.content };
    }
    const content: Anthropic.ContentBlockParam[] = m.attachments.map(
      (att) => ({
        type: "image",
        source: {
          type: "base64",
          // Anthropic's SDK types this narrowly; our guardrails already
          // restrict uploads to png/jpeg/webp/gif before this is reached.
          media_type: att.mimeType as
            | "image/png"
            | "image/jpeg"
            | "image/webp"
            | "image/gif",
          data: att.data,
        },
      }),
    );
    if (m.content) content.push({ type: "text", text: m.content });
    return { role: m.role, content };
  });
}

export const claudeProvider: AiProvider = {
  id: "claude",
  supportsVision: true,

  async generateWithTools(
    messages: ChatMessage[],
    tools: ToolDefinition[],
    systemPrompt: string,
  ): Promise<GenerateWithToolsResult> {
    const response = await client().messages.create({
      model: MODEL,
      max_tokens: 1024,
      system: systemPrompt,
      tools: toAnthropicTools(tools),
      messages: toAnthropicMessages(messages),
    });

    let text = "";
    const toolCalls: ToolCall[] = [];
    for (const block of response.content) {
      if (block.type === "text") {
        text += block.text;
      } else if (block.type === "tool_use") {
        toolCalls.push({
          id: block.id,
          name: block.name,
          arguments: block.input as Record<string, unknown>,
        });
      }
    }
    return { text, toolCalls };
  },

  async *streamText(messages: ChatMessage[], systemPrompt: string) {
    const stream = client().messages.stream({
      model: MODEL,
      max_tokens: 1024,
      system: systemPrompt,
      messages: toAnthropicMessages(messages),
    });

    for await (const event of stream) {
      if (event.type === "content_block_delta" && event.delta.type === "text_delta") {
        yield event.delta.text;
      }
    }
  },
};
