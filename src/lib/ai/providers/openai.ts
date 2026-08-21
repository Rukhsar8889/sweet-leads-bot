import { createOpenAiCompatibleProvider } from "./openai-compatible";

// "Codex" in the milestone brief maps to OpenAI's API generally — chat
// completions is the right endpoint for a conversational sales agent, not
// the code-specific Codex models. Configurable via OPENAI_MODEL in case a
// different model (including an org's own Codex-family access) should be
// used instead.
export const openaiProvider = createOpenAiCompatibleProvider({
  id: "openai",
  apiKeyEnv: "OPENAI_API_KEY",
  defaultModel: "gpt-4o-mini",
  modelEnv: "OPENAI_MODEL",
  supportsVision: true,
});
