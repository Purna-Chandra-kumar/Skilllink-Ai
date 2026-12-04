import { createOpenAICompatible } from "@ai-sdk/openai-compatible";

/** AI Gateway provider — server only. */
export function createAiGatewayProvider(
  apiKey: string,
  options?: { structuredOutputs?: boolean },
) {
  return createOpenAICompatible({
    name: "ai-gateway",
    baseURL: process.env["AI_GATEWAY_BASE_URL"] || "https://api.openai.com/v1",
    supportsStructuredOutputs: options?.structuredOutputs ?? false,
    headers: {
      Authorization: `Bearer ${apiKey}`,
    },
  });
}

export const CHAT_MODEL = process.env["AI_MODEL"] || "gpt-4o-mini";

export function requireAiApiKey() {
  const key = process.env["AI_GATEWAY_API_KEY"] || process.env["OPENAI_API_KEY"];
  if (!key) throw new Error("AI is not configured yet (missing AI_GATEWAY_API_KEY or OPENAI_API_KEY).");
  return key;
}

