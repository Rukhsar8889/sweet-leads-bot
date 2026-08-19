import { createOpenAiCompatibleProvider } from "./openai-compatible";

export const deepseekProvider = createOpenAiCompatibleProvider({
  id: "deepseek",
  apiKeyEnv: "DEEPSEEK_API_KEY",
  baseURL: "https://api.deepseek.com",
  defaultModel: "deepseek-chat",
  modelEnv: "DEEPSEEK_MODEL",
});
