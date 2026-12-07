import OpenAI from "openai";

export interface LLMMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface LLMClient {
  completeJson(messages: LLMMessage[]): Promise<string>;
}

export class AgentConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AgentConfigError";
  }
}

export class AgentValidationError extends Error {
  readonly attempts: number;
  readonly validationDetails: string;

  constructor(stage: string, attempts: number, validationDetails: string) {
    super(`${stage} failed schema validation after ${attempts} attempt(s):\n${validationDetails}`);
    this.name = "AgentValidationError";
    this.attempts = attempts;
    this.validationDetails = validationDetails;
  }
}

export interface OpenAIClientConfig {
  apiKey?: string;
  baseURL?: string;
  model?: string;
  temperature?: number;
}

export function normalizeOpenAIBaseUrl(rawBaseUrl?: string): string | undefined {
  const trimmed = (rawBaseUrl ?? "").trim();
  if (!trimmed) return undefined;
  return trimmed.replace(/\/chat\/completions\/?$/i, "").replace(/\/+$/, "");
}

export class OpenAICompatibleClient implements LLMClient {
  private readonly client: OpenAI;
  private readonly model: string;
  private readonly baseURL?: string;
  private readonly temperature: number;

  constructor(config?: OpenAIClientConfig) {
    const apiKey = (config?.apiKey ?? process.env.OPENAI_API_KEY ?? "").trim();
    if (!apiKey) {
      throw new AgentConfigError(
        'Missing OPENAI_API_KEY. Set OPENAI_API_KEY in your environment or .env file (see .env.example), or use "md2ppt render --input <deck.json>" for offline rendering.',
      );
    }

    this.baseURL = normalizeOpenAIBaseUrl(config?.baseURL ?? process.env.OPENAI_BASE_URL);
    this.model = (config?.model ?? process.env.OPENAI_MODEL ?? "").trim() || "gpt-4o-mini";
    this.temperature = config?.temperature ?? 0.3;

    this.client = new OpenAI({
      apiKey,
      baseURL: this.baseURL,
    });
  }

  async completeJson(messages: LLMMessage[]): Promise<string> {
    try {
      const response = await this.client.chat.completions.create({
        model: this.model,
        temperature: this.temperature,
        response_format: { type: "json_object" },
        messages,
      });
      return response.choices[0]?.message?.content ?? "";
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      // Graceful fallback for OpenAI-compatible gateways that reject response_format
      if (msg.toLowerCase().includes("response_format")) {
        const retryResponse = await this.client.chat.completions.create({
          model: this.model,
          temperature: this.temperature,
          messages,
        });
        return retryResponse.choices[0]?.message?.content ?? "";
      }
      throw new Error(
        `LLM request failed (model="${this.model}", baseURL="${this.baseURL ?? "https://api.openai.com/v1"}"): ${msg}`,
      );
    }
  }
}

export function extractJsonString(raw: string): string {
  const trimmed = raw.trim();
  const fencedMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fencedMatch?.[1]) {
    return fencedMatch[1].trim();
  }

  const firstBrace = trimmed.indexOf("{");
  const lastBrace = trimmed.lastIndexOf("}");
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    return trimmed.slice(firstBrace, lastBrace + 1);
  }

  return trimmed;
}
