import type { ZodError } from "zod";
import { type DeckIR, DeckIRSchema } from "./deck-ir.js";
import { type Outline, OutlineSchema } from "./outline.js";

export * from "./budgets.js";
export * from "./deck-ir.js";
export * from "./outline.js";
export * from "./source-context.js";

export function formatZodError(error: ZodError): string {
  return error.issues
    .map((issue) => {
      const path = issue.path.length > 0 ? issue.path.join(".") : "(root)";
      return `${path}: ${issue.message}`;
    })
    .join("\n");
}

export type ParsedInputDocument =
  | { type: "deck"; data: DeckIR }
  | { type: "outline"; data: Outline };

export function detectAndParseDocument(raw: unknown): ParsedInputDocument {
  if (raw && typeof raw === "object" && !Array.isArray(raw)) {
    const obj = raw as Record<string, unknown>;
    if (obj.kind === "deck" || ("meta" in obj && !("repoSummary" in obj))) {
      return { type: "deck", data: DeckIRSchema.parse(raw) };
    }
    if (obj.kind === "outline" || "repoSummary" in obj) {
      return { type: "outline", data: OutlineSchema.parse(raw) };
    }
  }

  const deckResult = DeckIRSchema.safeParse(raw);
  if (deckResult.success) {
    return { type: "deck", data: deckResult.data };
  }

  const outlineResult = OutlineSchema.safeParse(raw);
  if (outlineResult.success) {
    return { type: "outline", data: outlineResult.data };
  }

  throw new Error(
    [
      "Input JSON does not match DeckIRSchema or OutlineSchema.",
      "--- DeckIR errors ---",
      formatZodError(deckResult.error),
      "--- Outline errors ---",
      formatZodError(outlineResult.error),
    ].join("\n"),
  );
}
