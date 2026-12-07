import { readFile } from "node:fs/promises";
import path from "node:path";
import type { MarkdownSection, UserNotes, UserNotesFrontmatter } from "../schema/index.js";
import { IngestError } from "./errors.js";

export function detectLanguage(text: string): "zh" | "en" {
  const cjkMatches = text.match(/[\u4e00-\u9fff]/g);
  const cjkCount = cjkMatches ? cjkMatches.length : 0;
  return cjkCount >= 12 ? "zh" : "en";
}

export function splitMarkdownSections(markdown: string): MarkdownSection[] {
  const lines = markdown.replace(/\r\n/g, "\n").split("\n");
  const sections: MarkdownSection[] = [];

  let currentHeading = "Overview";
  let currentLevel = 1;
  let buffer: string[] = [];
  let inFence = false;

  const flush = () => {
    const content = buffer.join("\n").trim();
    if (content || sections.length > 0 || currentHeading !== "Overview") {
      sections.push({
        heading: currentHeading,
        level: currentLevel,
        content,
      });
    }
    buffer = [];
  };

  for (const line of lines) {
    if (/^\s*```/.test(line)) {
      inFence = !inFence;
      buffer.push(line);
      continue;
    }

    if (!inFence) {
      const headingMatch = line.match(/^(#{1,6})\s+(.+?)\s*#*$/);
      if (headingMatch) {
        if (buffer.join("\n").trim().length > 0 || currentHeading !== "Overview") {
          flush();
        }
        currentLevel = headingMatch[1]?.length ?? 1;
        currentHeading = headingMatch[2]?.trim() ?? "Untitled";
        continue;
      }
    }

    buffer.push(line);
  }

  flush();
  return sections.filter((s) => s.heading.length > 0);
}

export function parseFrontmatter(rawMarkdown: string): {
  frontmatter: UserNotesFrontmatter;
  bodyMarkdown: string;
} {
  const normalized = rawMarkdown.replace(/\r\n/g, "\n");
  const match = normalized.match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/);
  if (!match) {
    return {
      frontmatter: {},
      bodyMarkdown: normalized.trim(),
    };
  }

  const yamlBlock = match[1] ?? "";
  const bodyMarkdown = (match[2] ?? "").trim();
  const frontmatter: UserNotesFrontmatter = {};

  for (const line of yamlBlock.split("\n")) {
    const kv = line.match(/^\s*([a-zA-Z_]+)\s*:\s*(.+?)\s*$/);
    if (!kv) continue;
    const key = kv[1]?.toLowerCase();
    const rawVal = (kv[2] ?? "").replace(/^["']|["']$/g, "").trim();
    if (!rawVal) continue;

    if (key === "title") frontmatter.title = rawVal;
    if (key === "author") frontmatter.author = rawVal;
    if (key === "date") frontmatter.date = rawVal;
    if (key === "lang" || key === "language") {
      if (rawVal === "zh" || rawVal === "en") {
        frontmatter.language = rawVal;
      }
    }
  }

  return { frontmatter, bodyMarkdown };
}

export async function readUserNotes(filePath: string): Promise<UserNotes> {
  const resolvedPath = path.resolve(filePath);
  let rawMarkdown: string;
  try {
    rawMarkdown = await readFile(resolvedPath, "utf-8");
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code;
    throw new IngestError(
      "NOTES_NOT_FOUND",
      `Failed to read local Markdown notes at "${resolvedPath}" (${code ?? "unknown error"}).`,
      "Verify the --notes file path exists and is readable as UTF-8 text.",
    );
  }

  if (!rawMarkdown.trim()) {
    throw new IngestError(
      "NOTES_EMPTY",
      `Local Markdown notes file "${resolvedPath}" is empty.`,
      "Add your presentation outline headings and key points to the Markdown file before running md2ppt.",
    );
  }

  const { frontmatter, bodyMarkdown } = parseFrontmatter(rawMarkdown);
  const effectiveBody = bodyMarkdown || rawMarkdown.trim();
  const sections = splitMarkdownSections(effectiveBody);
  const detectedLanguage = frontmatter.language ?? detectLanguage(effectiveBody);

  return {
    filePath: resolvedPath,
    rawMarkdown,
    bodyMarkdown: effectiveBody,
    frontmatter,
    sections,
    detectedLanguage,
  };
}
