import type { ZodType, ZodTypeDef } from "zod";
import { formatZodError } from "../schema/index.js";
import {
  AgentValidationError,
  type LLMClient,
  type LLMMessage,
  extractJsonString,
} from "./llm-client.js";

export interface StructuredRunOptions<T> {
  stageName: string;
  llm: LLMClient;
  schema: ZodType<T, ZodTypeDef, unknown>;
  systemPrompt: string;
  userPrompt: string;
  maxRetries?: number;
  onRetry?: (attempt: number, errorDetails: string) => void;
}

export interface StructuredRunResult<T> {
  data: T;
  attempts: number;
}

export async function runStructuredAgent<T>(
  options: StructuredRunOptions<T>,
): Promise<StructuredRunResult<T>> {
  const maxRetries = options.maxRetries ?? 2;
  const maxAttempts = maxRetries + 1;

  const messages: LLMMessage[] = [
    { role: "system", content: options.systemPrompt },
    { role: "user", content: options.userPrompt },
  ];

  let lastErrorDetails = "Unknown validation error";

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    const rawContent = await options.llm.completeJson(messages);
    const jsonText = extractJsonString(rawContent);

    let parsedJson: unknown;
    try {
      parsedJson = JSON.parse(jsonText);
    } catch (error) {
      lastErrorDetails = `Invalid JSON syntax: ${error instanceof Error ? error.message : String(error)}`;
      if (attempt < maxAttempts) {
        options.onRetry?.(attempt, lastErrorDetails);
        messages.push({ role: "assistant", content: rawContent });
        messages.push({
          role: "user",
          content: `Your previous output could not be parsed as valid JSON.\nError:\n${lastErrorDetails}\n\nReturn ONLY a single valid JSON object with no markdown fences or commentary.`,
        });
        continue;
      }
      throw new AgentValidationError(options.stageName, attempt, lastErrorDetails);
    }

    const result = options.schema.safeParse(parsedJson);
    if (result.success) {
      return {
        data: result.data,
        attempts: attempt,
      };
    }

    lastErrorDetails = formatZodError(result.error);
    if (attempt < maxAttempts) {
      options.onRetry?.(attempt, lastErrorDetails);
      messages.push({ role: "assistant", content: rawContent });
      messages.push({
        role: "user",
        content: `Your previous JSON failed strict schema validation. Fix EVERY issue below (shorten text or trim lines/items where budgets are exceeded) and return ONLY the corrected complete JSON object:\n\n${lastErrorDetails}`,
      });
    }
  }

  throw new AgentValidationError(options.stageName, maxAttempts, lastErrorDetails);
}
