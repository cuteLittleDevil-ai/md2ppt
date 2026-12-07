import type { RepoMeta } from "../schema/index.js";
import { IngestError } from "./errors.js";
import type { ParsedGitHubRepo } from "./github-url.js";

export interface GitHubFetchOptions {
  token?: string;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
}

interface GitHubRepoApiResponse {
  name: string;
  full_name: string;
  description: string | null;
  stargazers_count: number;
  forks_count: number;
  language: string | null;
  license: { spdx_id?: string | null; name?: string | null } | null;
  topics?: string[];
  default_branch?: string;
  html_url: string;
}

interface GitHubReadmeApiResponse {
  content?: string;
  encoding?: string;
}

function buildHeaders(token?: string): Record<string, string> {
  const headers: Record<string, string> = {
    Accept: "application/vnd.github+json",
    "User-Agent": "md2ppt-cli/0.1.0",
    "X-GitHub-Api-Version": "2022-11-28",
  };
  if (token?.trim()) {
    headers.Authorization = `Bearer ${token.trim()}`;
  }
  return headers;
}

function handleGitHubHttpError(status: number, repoFullName: string, hasToken: boolean): never {
  if (status === 404) {
    throw new IngestError(
      "GITHUB_NOT_FOUND",
      `GitHub repository or README not found for "${repoFullName}" (HTTP 404).`,
      hasToken
        ? "Verify the repository owner/name and confirm your GITHUB_TOKEN has read access, or pass --readme <local-file>."
        : "Verify the repository URL is public and spelled correctly. For private repos, set GITHUB_TOKEN in .env, or pass --readme <local-file>.",
      status,
    );
  }

  if (status === 403 || status === 429) {
    throw new IngestError(
      "GITHUB_RATE_LIMITED",
      `GitHub API access denied or rate limited for "${repoFullName}" (HTTP ${status}).`,
      "Set GITHUB_TOKEN in your environment or .env file to raise the GitHub API quota (from 60/hr to 5,000/hr), or use --readme <local-file> for offline mode.",
      status,
    );
  }

  throw new IngestError(
    "GITHUB_API_ERROR",
    `GitHub API request failed for "${repoFullName}" with HTTP ${status}.`,
    "Check your network connection or pass --readme <local-file> to run from a local README.",
    status,
  );
}

export async function fetchGitHubRepoMeta(
  repo: ParsedGitHubRepo,
  options?: GitHubFetchOptions,
): Promise<RepoMeta> {
  const fetchImpl = options?.fetchImpl ?? fetch;
  const timeoutMs = options?.timeoutMs ?? 10_000;
  const token = options?.token ?? process.env.GITHUB_TOKEN;
  const apiUrl = `https://api.github.com/repos/${repo.owner}/${repo.repo}`;

  let response: Response;
  try {
    response = await fetchImpl(apiUrl, {
      headers: buildHeaders(token),
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (error) {
    throw new IngestError(
      "GITHUB_API_ERROR",
      `Network error fetching GitHub metadata for "${repo.fullName}": ${error instanceof Error ? error.message : String(error)}`,
      "Check your network connectivity or retry with GITHUB_TOKEN configured.",
    );
  }

  if (!response.ok) {
    handleGitHubHttpError(response.status, repo.fullName, Boolean(token?.trim()));
  }

  const data = (await response.json()) as GitHubRepoApiResponse;
  const licenseName =
    data.license?.spdx_id && data.license.spdx_id !== "NOASSERTION"
      ? data.license.spdx_id
      : (data.license?.name ?? null);

  return {
    owner: repo.owner,
    repo: data.name || repo.repo,
    fullName: data.full_name || repo.fullName,
    description: data.description ?? "",
    stars: data.stargazers_count ?? 0,
    forks: data.forks_count ?? 0,
    language: data.language ?? null,
    license: licenseName,
    topics: Array.isArray(data.topics) ? data.topics : [],
    defaultBranch: data.default_branch ?? "main",
    htmlUrl: data.html_url || repo.htmlUrl,
  };
}

export async function fetchGitHubReadme(
  repo: ParsedGitHubRepo,
  options?: GitHubFetchOptions,
): Promise<string> {
  const fetchImpl = options?.fetchImpl ?? fetch;
  const timeoutMs = options?.timeoutMs ?? 10_000;
  const token = options?.token ?? process.env.GITHUB_TOKEN;
  const apiUrl = `https://api.github.com/repos/${repo.owner}/${repo.repo}/readme`;

  let response: Response;
  try {
    response = await fetchImpl(apiUrl, {
      headers: buildHeaders(token),
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (error) {
    throw new IngestError(
      "GITHUB_API_ERROR",
      `Network error fetching README for "${repo.fullName}": ${error instanceof Error ? error.message : String(error)}`,
      "Check your network connectivity or pass --readme <local-file> for offline execution.",
    );
  }

  if (!response.ok) {
    handleGitHubHttpError(response.status, repo.fullName, Boolean(token?.trim()));
  }

  const contentType = response.headers.get("content-type") ?? "";
  if (contentType.includes("application/json")) {
    const json = (await response.json()) as GitHubReadmeApiResponse;
    if (json.content && json.encoding === "base64") {
      return Buffer.from(json.content.replace(/\n/g, ""), "base64").toString("utf-8");
    }
    return json.content ?? "";
  }

  return response.text();
}
