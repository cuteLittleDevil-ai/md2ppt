import { type BundledLanguage, bundledLanguages, codeToTokens } from "shiki";
import { SCIFI_COLORS } from "../theme/scifi/tokens.js";
import type { PptxTextProps } from "./pptx-types.js";

const LANGUAGE_ALIASES: Record<string, BundledLanguage> = {
  ts: "typescript",
  tsx: "tsx",
  js: "javascript",
  jsx: "jsx",
  mjs: "javascript",
  cjs: "javascript",
  sh: "bash",
  shell: "bash",
  zsh: "bash",
  bash: "bash",
  py: "python",
  python: "python",
  go: "go",
  golang: "go",
  rs: "rust",
  rust: "rust",
  rb: "ruby",
  yml: "yaml",
  yaml: "yaml",
  md: "markdown",
  json: "json",
  sql: "sql",
  dockerfile: "dockerfile",
  docker: "dockerfile",
  java: "java",
  kt: "kotlin",
  kotlin: "kotlin",
  cs: "csharp",
  cpp: "cpp",
  c: "c",
  html: "html",
  css: "css",
  toml: "toml",
  graphql: "graphql",
};

export interface HighlightCodeResult {
  runs: PptxTextProps[];
  usedFallback: boolean;
  resolvedLanguage: string;
}

export function resolveShikiLanguage(input: string): BundledLanguage | null {
  const normalized = input.trim().toLowerCase();
  if (!normalized) return null;
  if (normalized in LANGUAGE_ALIASES) {
    return LANGUAGE_ALIASES[normalized] ?? null;
  }
  if (normalized in bundledLanguages) {
    return normalized as BundledLanguage;
  }
  return null;
}

function normalizeHex(color: string | undefined, fallback: string): string {
  if (!color) return fallback;
  const cleaned = color.replace(/^#/, "").trim();
  if (/^[0-9a-fA-F]{6}$/.test(cleaned)) {
    return cleaned.toUpperCase();
  }
  if (/^[0-9a-fA-F]{8}$/.test(cleaned)) {
    return cleaned.slice(0, 6).toUpperCase();
  }
  return fallback;
}

export async function highlightCodeToTextRuns(
  code: string,
  language: string,
  options?: {
    fontFace?: string;
    fontSize?: number;
    onWarning?: (message: string) => void;
  },
): Promise<HighlightCodeResult> {
  const fontFace = options?.fontFace ?? "JetBrains Mono";
  const fontSize = options?.fontSize ?? 11.5;
  const onWarning = options?.onWarning ?? ((msg: string) => console.warn(msg));
  const normalizedCode = code.replace(/\r\n/g, "\n").trimEnd();
  const resolved = resolveShikiLanguage(language);

  if (!resolved) {
    onWarning(
      `[md2ppt] Shiki does not support language "${language}"; falling back to plain monospace text.`,
    );
    const lines = normalizedCode.split("\n");
    const runs: PptxTextProps[] = lines.map((line, index) => ({
      text: line.length > 0 ? line : " ",
      options: {
        fontFace,
        fontSize,
        color: SCIFI_COLORS.textBody,
        breakLine: index < lines.length - 1,
      },
    }));
    return {
      runs,
      usedFallback: true,
      resolvedLanguage: "text",
    };
  }

  try {
    const result = await codeToTokens(normalizedCode, {
      lang: resolved,
      theme: "tokyo-night",
    });

    const runs: PptxTextProps[] = [];
    const lines = result.tokens;

    lines.forEach((lineTokens, lineIdx) => {
      const isLastLine = lineIdx === lines.length - 1;
      if (lineTokens.length === 0) {
        runs.push({
          text: " ",
          options: {
            fontFace,
            fontSize,
            color: SCIFI_COLORS.textBody,
            breakLine: !isLastLine,
          },
        });
        return;
      }

      lineTokens.forEach((token, tokenIdx) => {
        const isLastTokenInLine = tokenIdx === lineTokens.length - 1;
        runs.push({
          text: token.content,
          options: {
            fontFace,
            fontSize,
            color: normalizeHex(token.color, SCIFI_COLORS.textBody),
            bold: token.fontStyle === 2,
            italic: token.fontStyle === 1,
            breakLine: isLastTokenInLine && !isLastLine,
          },
        });
      });
    });

    return {
      runs,
      usedFallback: false,
      resolvedLanguage: resolved,
    };
  } catch (error) {
    onWarning(
      `[md2ppt] Shiki highlight failed for "${language}" (${error instanceof Error ? error.message : String(error)}); falling back to plain monospace text.`,
    );
    const lines = normalizedCode.split("\n");
    const runs: PptxTextProps[] = lines.map((line, index) => ({
      text: line.length > 0 ? line : " ",
      options: {
        fontFace,
        fontSize,
        color: SCIFI_COLORS.textBody,
        breakLine: index < lines.length - 1,
      },
    }));
    return {
      runs,
      usedFallback: true,
      resolvedLanguage: "text",
    };
  }
}
