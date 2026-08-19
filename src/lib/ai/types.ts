export type ChatRole = "user" | "assistant";

export type ChatMessage = {
  role: ChatRole;
  content: string;
};

export type ToolCall = {
  id: string;
  name: string;
  arguments: Record<string, unknown>;
};

/** Canonical, provider-agnostic tool definition (JSON-schema parameters). */
export type ToolDefinition = {
  name: string;
  description: string;
  parameters: {
    type: "object";
    properties: Record<string, unknown>;
    required?: string[];
  };
};

export type ToolResult = {
  toolCallId: string;
  name: string;
  result: unknown;
};

export type ProviderId = "gemini" | "claude" | "openai" | "deepseek";

/** Non-streaming call used to decide whether the agent wants to invoke a tool. */
export type GenerateWithToolsResult = {
  text: string;
  toolCalls: ToolCall[];
};

export interface AiProvider {
  id: ProviderId;
  generateWithTools(
    messages: ChatMessage[],
    tools: ToolDefinition[],
    systemPrompt: string,
  ): Promise<GenerateWithToolsResult>;
  streamText(
    messages: ChatMessage[],
    systemPrompt: string,
  ): AsyncGenerator<string>;
}
