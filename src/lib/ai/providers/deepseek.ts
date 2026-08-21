import { createOpenAiCompatibleProvider } from "./openai-compatible";

export const deepseekProvider = createOpenAiCompatibleProvider({
  id: "deepseek",
  apiKeyEnv: "DEEPSEEK_API_KEY",
  baseURL: "https://api.deepseek.com",
  defaultModel: "deepseek-chat",
  modelEnv: "DEEPSEEK_MODEL",
  // deepseek-chat has no vision support — the chain filters this provider
  // out entirely for any turn carrying an image attachment.
  supportsVision: false,
});
