import type { CleanedReadme, CodeBlockRef, ImageRef } from "../schema/index.js";
import { splitMarkdownSections } from "./notes-reader.js";

const BADGE_URL_PATTERNS: RegExp[] = [
  /img\.shields\.io/i,
  /shields\.io/i,
  /badge\.fury\.io/i,
  /badgen\.net/i,
  /codecov\.io/i,
  /coveralls\.io/i,
  /circleci\.com\/.*\.svg/i,
  /travis-ci\.(org|com)/i,
  /david-dm\.org/i,
  /snyk\.io\/test/i,
  /github\.com\/[^/]+\/[^/]+\/(actions\/)?workflows\/[^)]+badge\.svg/i,
  /vercel\.com\/button/i,
  /netlify\.com\/img\/deploy/i,
  /contrib\.rocks/i,
  /contributors-img\.web\.app/i,
  /opencollective\.com\/.*\/badge/i,
  /star-history\.com/i,
  /avatars\.githubusercontent\.com/i,
];

export function isNoiseImageUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return true;
  if (trimmed.startsWith("data:")) return true;
  return BADGE_URL_PATTERNS.some((pattern) => pattern.test(trimmed));
}

export function rewriteImageUrl(
  rawUrl: string,
  repoInfo: { owner: string; repo: string; defaultBranch: string },
): string | null {
  const trimmed = rawUrl.trim().replace(/^<|>$/g, "");
  if (!trimmed || trimmed.startsWith("#") || trimmed.startsWith("data:")) {
    return null;
  }

  if (/^https?:\/\//i.test(trimmed)) {
    // Convert github.com/.../blob/... to raw.githubusercontent.com/...
    const blobMatch = trimmed.match(
      /^https?:\/\/github\.com\/([^/]+)\/([^/]+)\/blob\/([^/]+)\/(.+?)(?:\?.*)?$/i,
    );
    if (blobMatch) {
      return `https://raw.githubusercontent.com/${blobMatch[1]}/${blobMatch[2]}/${blobMatch[3]}/${blobMatch[4]}`;
    }
    return trimmed;
  }

  // Relative path inside repository
  const normalizedPath = trimmed
    .replace(/^\.\//, "")
    .replace(/^\/+/, "")
    .split("?")[0]
    ?.split("#")[0];

  if (!normalizedPath) return null;

  return `https://raw.githubusercontent.com/${repoInfo.owner}/${repoInfo.repo}/${repoInfo.defaultBranch}/${normalizedPath}`;
}

export function cleanReadmeMarkdown(
  rawReadme: string,
  repoInfo: { owner: string; repo: string; defaultBranch: string },
  source: "github" | "local" = "github",
): CleanedReadme {
  let text = rawReadme.replace(/\r\n/g, "\n");

  // 1. Strip HTML comments
  text = text.replace(/<!--[\s\S]*?-->/g, "");

  // 2. Remove linked badge images: [![alt](badgeUrl)](target)
  text = text.replace(
    /\[!\[([^\]]*)\]\(([^)\s]+)(?:\s+"[^"]*")?\)\]\([^)]+\)/g,
    (match, _alt, imgUrl) => {
      return isNoiseImageUrl(String(imgUrl)) ? "" : match;
    },
  );

  // 3. Remove HTML anchor-wrapped noise images (badges / contributor avatar walls)
  text = text.replace(
    /<a\b[^>]*>\s*<img\b[^>]*src=["']([^"']+)["'][^>]*>\s*<\/a>/gi,
    (match, src) => (isNoiseImageUrl(String(src)) ? "" : match),
  );

  // 4. Collect & rewrite valid images while stripping noise images
  const images: ImageRef[] = [];
  const seenImages = new Set<string>();

  const registerImage = (alt: string, originalUrl: string): string | null => {
    if (isNoiseImageUrl(originalUrl)) {
      return null;
    }
    const rewritten = rewriteImageUrl(originalUrl, repoInfo);
    if (!rewritten || isNoiseImageUrl(rewritten)) {
      return null;
    }
    if (!seenImages.has(rewritten)) {
      seenImages.add(rewritten);
      images.push({
        alt: alt.trim(),
        url: rewritten,
        originalUrl,
      });
    }
    return rewritten;
  };

  // Markdown images ![alt](url)
  text = text.replace(/!\[([^\]]*)\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g, (_match, alt, url) => {
    const rewritten = registerImage(String(alt), String(url));
    if (!rewritten) return "";
    return `![${String(alt).trim()}](${rewritten})`;
  });

  // HTML <img src="..." alt="...">
  text = text.replace(/<img\b[^>]*>/gi, (tag) => {
    const srcMatch = tag.match(/\bsrc=["']([^"']+)["']/i);
    if (!srcMatch?.[1]) return "";
    const altMatch = tag.match(/\balt=["']([^"']*)["']/i);
    const rewritten = registerImage(altMatch?.[1] ?? "", srcMatch[1]);
    if (!rewritten) return "";
    return `![${(altMatch?.[1] ?? "").trim()}](${rewritten})`;
  });

  // 5. Remove decorative HTML wrappers while preserving inner content
  text = text.replace(
    /<\/?(?:div|p|span|center|picture|source|section|header|footer|sub|sup|kbd|details|summary)\b[^>]*>/gi,
    "",
  );
  text = text.replace(/<br\s*\/?>/gi, "\n");
  text = text.replace(/<hr\s*\/?>/gi, "\n---\n");

  // 6. Collapse excessive blank lines
  text = text
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  // 7. Split sections and extract fenced code blocks with section context
  const sections = splitMarkdownSections(text);
  const codeBlocks: CodeBlockRef[] = [];

  for (const section of sections) {
    const fenceRegex = /```([a-zA-Z0-9_+-]*)\n([\s\S]*?)```/g;
    let match: RegExpExecArray | null = fenceRegex.exec(section.content);
    while (match !== null) {
      const lang = (match[1] ?? "").trim() || "text";
      const code = (match[2] ?? "").trim();
      if (code.length > 0) {
        codeBlocks.push({
          language: lang,
          code,
          section: section.heading,
        });
      }
      match = fenceRegex.exec(section.content);
    }
  }

  return {
    source,
    cleanedMarkdown: text,
    sections,
    codeBlocks,
    images,
  };
}
