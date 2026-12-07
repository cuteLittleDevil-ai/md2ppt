import { IngestError } from "./errors.js";

export interface ParsedGitHubRepo {
  owner: string;
  repo: string;
  fullName: string;
  htmlUrl: string;
}

const VALID_SEGMENT = /^[A-Za-z0-9_.-]+$/;

export function parseGitHubRepoUrl(input: string): ParsedGitHubRepo {
  const trimmed = input.trim();
  if (!trimmed) {
    throw new IngestError(
      "INVALID_GITHUB_URL",
      "GitHub repository URL is empty.",
      'Provide a repository URL like "https://github.com/owner/repo" or shorthand "owner/repo".',
    );
  }

  // Shorthand: owner/repo (optionally ending with .git)
  if (!trimmed.includes("://") && !trimmed.startsWith("github.com/")) {
    const clean = trimmed.replace(/^\/+|\/+$/g, "");
    const parts = clean.split("/");
    if (parts.length === 2) {
      const owner = parts[0] ?? "";
      const rawRepo = parts[1] ?? "";
      const repo = rawRepo.replace(/\.git$/i, "");
      if (owner && repo && VALID_SEGMENT.test(owner) && VALID_SEGMENT.test(repo)) {
        return {
          owner,
          repo,
          fullName: `${owner}/${repo}`,
          htmlUrl: `https://github.com/${owner}/${repo}`,
        };
      }
    }
    throw new IngestError(
      "INVALID_GITHUB_URL",
      `Invalid GitHub repository reference: "${input}".`,
      'Use "https://github.com/owner/repo" or shorthand "owner/repo".',
    );
  }

  const normalizedUrl = trimmed.startsWith("github.com/") ? `https://${trimmed}` : trimmed;
  let parsed: URL;
  try {
    parsed = new URL(normalizedUrl);
  } catch {
    throw new IngestError(
      "INVALID_GITHUB_URL",
      `Cannot parse GitHub URL: "${input}".`,
      'Use a valid GitHub URL such as "https://github.com/owner/repo".',
    );
  }

  const host = parsed.hostname.toLowerCase();
  if (host !== "github.com" && host !== "www.github.com") {
    throw new IngestError(
      "INVALID_GITHUB_URL",
      `Unsupported Git host "${parsed.hostname}". Only github.com is supported in MVP.`,
      'Provide a github.com URL such as "https://github.com/owner/repo".',
    );
  }

  const segments = parsed.pathname.split("/").filter(Boolean);
  const owner = segments[0] ?? "";
  const rawRepo = segments[1] ?? "";
  const repo = rawRepo.replace(/\.git$/i, "");

  if (!owner || !repo || !VALID_SEGMENT.test(owner) || !VALID_SEGMENT.test(repo)) {
    throw new IngestError(
      "INVALID_GITHUB_URL",
      `GitHub URL "${input}" is missing owner or repository name.`,
      'Provide a full repository URL like "https://github.com/owner/repo".',
    );
  }

  return {
    owner,
    repo,
    fullName: `${owner}/${repo}`,
    htmlUrl: `https://github.com/${owner}/${repo}`,
  };
}
