import { readFile } from "node:fs/promises";
import path from "node:path";
import { type RepoMeta, type SourceContext, SourceContextSchema } from "../schema/index.js";
import { IngestError } from "./errors.js";
import {
  type GitHubFetchOptions,
  fetchGitHubReadme,
  fetchGitHubRepoMeta,
} from "./github-client.js";
import { parseGitHubRepoUrl } from "./github-url.js";
import { readUserNotes } from "./notes-reader.js";
import { cleanReadmeMarkdown } from "./readme-cleaner.js";

export interface IngestOptions extends GitHubFetchOptions {
  notesPath: string;
  repoUrl: string;
  readmePath?: string;
  /** Optional offline fallback when --readme is provided and GitHub metadata cannot be fetched */
  allowOfflineMetaFallback?: boolean;
  onWarning?: (message: string) => void;
}

export async function ingestSources(options: IngestOptions): Promise<SourceContext> {
  const userNotes = await readUserNotes(options.notesPath);
  const parsedRepo = parseGitHubRepoUrl(options.repoUrl);

  let rawReadme: string;
  let readmeSource: "github" | "local" = "github";

  if (options.readmePath) {
    const resolvedReadme = path.resolve(options.readmePath);
    try {
      rawReadme = await readFile(resolvedReadme, "utf-8");
      readmeSource = "local";
    } catch (error) {
      const code = (error as NodeJS.ErrnoException).code;
      throw new IngestError(
        "README_NOT_FOUND",
        `Failed to read local README at "${resolvedReadme}" (${code ?? "unknown error"}).`,
        "Verify the --readme path exists and is readable as UTF-8 text.",
      );
    }
  } else {
    rawReadme = "";
  }

  let repoMeta: RepoMeta;
  try {
    repoMeta = await fetchGitHubRepoMeta(parsedRepo, options);
  } catch (error) {
    if (options.readmePath && options.allowOfflineMetaFallback) {
      options.onWarning?.(
        `[md2ppt] Could not fetch GitHub metadata for ${parsedRepo.fullName}; using minimal offline metadata because --readme was provided.`,
      );
      repoMeta = {
        owner: parsedRepo.owner,
        repo: parsedRepo.repo,
        fullName: parsedRepo.fullName,
        description: "",
        stars: 0,
        forks: 0,
        language: null,
        license: null,
        topics: [],
        defaultBranch: "main",
        htmlUrl: parsedRepo.htmlUrl,
      };
    } else {
      throw error;
    }
  }

  if (!options.readmePath) {
    rawReadme = await fetchGitHubReadme(parsedRepo, options);
  }

  const readme = cleanReadmeMarkdown(
    rawReadme,
    {
      owner: repoMeta.owner,
      repo: repoMeta.repo,
      defaultBranch: repoMeta.defaultBranch,
    },
    readmeSource,
  );

  return SourceContextSchema.parse({
    userNotes,
    repoMeta,
    readme,
  });
}

export * from "./errors.js";
export * from "./github-client.js";
export * from "./github-url.js";
export * from "./notes-reader.js";
export * from "./readme-cleaner.js";
