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

export const claudeProvider: AiProvider = {
  id: "claude",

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
      messages: messages.map((m) => ({ role: m.role, content: m.content })),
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
      messages: messages.map((m) => ({ role: m.role, content: m.content })),
    });

    for await (const event of stream) {
      if (event.type === "content_block_delta" && event.delta.type === "text_delta") {
        yield event.delta.text;
      }
    }
  },
};
