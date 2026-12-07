import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import {
  IngestError,
  cleanReadmeMarkdown,
  ingestSources,
  parseGitHubRepoUrl,
  readUserNotes,
} from "../src/ingest/index.js";

const tempDirs: string[] = [];

function createTempDir(): string {
  const dir = mkdtempSync(path.join(os.tmpdir(), "md2ppt-ingest-"));
  tempDirs.push(dir);
  return dir;
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir) rmSync(dir, { recursive: true, force: true });
  }
});

describe("parseGitHubRepoUrl", () => {
  it("parses standard URLs, .git suffixes, subpaths, and owner/repo shorthand", () => {
    expect(parseGitHubRepoUrl("https://github.com/colinhacks/zod")).toEqual({
      owner: "colinhacks",
      repo: "zod",
      fullName: "colinhacks/zod",
      htmlUrl: "https://github.com/colinhacks/zod",
    });

    expect(parseGitHubRepoUrl("https://github.com/colinhacks/zod.git")).toEqual({
      owner: "colinhacks",
      repo: "zod",
      fullName: "colinhacks/zod",
      htmlUrl: "https://github.com/colinhacks/zod",
    });

    expect(parseGitHubRepoUrl("https://github.com/colinhacks/zod/tree/main/src")).toEqual({
      owner: "colinhacks",
      repo: "zod",
      fullName: "colinhacks/zod",
      htmlUrl: "https://github.com/colinhacks/zod",
    });

    expect(parseGitHubRepoUrl("colinhacks/zod")).toEqual({
      owner: "colinhacks",
      repo: "zod",
      fullName: "colinhacks/zod",
      htmlUrl: "https://github.com/colinhacks/zod",
    });
  });

  it("throws structured IngestError on invalid URLs or non-GitHub hosts", () => {
    expect(() => parseGitHubRepoUrl("https://gitlab.com/foo/bar")).toThrowError(IngestError);
    expect(() => parseGitHubRepoUrl("just-a-word")).toThrowError(IngestError);
  });
});

describe("cleanReadmeMarkdown", () => {
  it("strips badges, HTML comments, and contributor walls while rewriting relative image URLs", () => {
    const raw = `
<!-- secret maintainer comment -->
<div align="center">
[![npm](https://img.shields.io/npm/v/demo.svg)](https://npmjs.com/package/demo)
[![Build](https://badge.fury.io/js/demo.svg)](https://badge.fury.io)
</div>

# Demo Tool

![Architecture Diagram](./docs/images/arch.png)
<img src="assets/flow.webp" alt="Pipeline Flow" />
<a href="https://github.com/acme/demo/graphs/contributors"><img src="https://contrib.rocks/image?repo=acme/demo" /></a>

## Quickstart

\`\`\`ts
import { run } from "demo";
run();
\`\`\`
`;

    const cleaned = cleanReadmeMarkdown(raw, {
      owner: "acme",
      repo: "demo",
      defaultBranch: "main",
    });

    expect(cleaned.cleanedMarkdown).not.toContain("secret maintainer comment");
    expect(cleaned.cleanedMarkdown).not.toContain("shields.io");
    expect(cleaned.cleanedMarkdown).not.toContain("badge.fury.io");
    expect(cleaned.cleanedMarkdown).not.toContain("contrib.rocks");

    expect(cleaned.images).toEqual([
      {
        alt: "Architecture Diagram",
        url: "https://raw.githubusercontent.com/acme/demo/main/docs/images/arch.png",
        originalUrl: "./docs/images/arch.png",
      },
      {
        alt: "Pipeline Flow",
        url: "https://raw.githubusercontent.com/acme/demo/main/assets/flow.webp",
        originalUrl: "assets/flow.webp",
      },
    ]);

    expect(cleaned.codeBlocks).toHaveLength(1);
    expect(cleaned.codeBlocks[0]).toMatchObject({
      language: "ts",
      section: "Quickstart",
    });
  });
});

describe("readUserNotes & ingestSources", () => {
  it("parses frontmatter, detects language, and supports local --readme override", async () => {
    const dir = createTempDir();
    const notesPath = path.join(dir, "notes.md");
    const readmePath = path.join(dir, "README.md");

    writeFileSync(
      notesPath,
      `---
title: 我的 Zod 分享
author: 陈懂
date: 2026-12
---

# 开场痛点

为什么接口数据总在运行时炸掉。

# 核心特性

讲清楚类型推导和错误提示。
`,
      "utf-8",
    );

    writeFileSync(
      readmePath,
      `# Zod
![Logo](./logo.png)
\`\`\`ts
const User = z.object({ name: z.string() });
\`\`\`
`,
      "utf-8",
    );

    const notes = await readUserNotes(notesPath);
    expect(notes.frontmatter).toEqual({
      title: "我的 Zod 分享",
      author: "陈懂",
      date: "2026-12",
    });
    expect(notes.detectedLanguage).toBe("zh");
    expect(notes.sections).toHaveLength(2);

    const fakeFetch: typeof fetch = async () =>
      new Response(
        JSON.stringify({
          name: "zod",
          full_name: "colinhacks/zod",
          description: "TypeScript-first schema validation",
          stargazers_count: 35000,
          forks_count: 1200,
          language: "TypeScript",
          license: { spdx_id: "MIT" },
          topics: ["typescript", "zod"],
          default_branch: "main",
          html_url: "https://github.com/colinhacks/zod",
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      );

    const context = await ingestSources({
      notesPath,
      repoUrl: "colinhacks/zod",
      readmePath,
      fetchImpl: fakeFetch,
    });

    expect(context.repoMeta.stars).toBe(35000);
    expect(context.readme.source).toBe("local");
    expect(context.readme.images[0]?.url).toBe(
      "https://raw.githubusercontent.com/colinhacks/zod/main/logo.png",
    );
  });

  it("throws structured IngestError with GITHUB_TOKEN guidance on 403 rate limit and 404", async () => {
    const dir = createTempDir();
    const notesPath = path.join(dir, "notes.md");
    writeFileSync(notesPath, "# Outline\nPoint 1", "utf-8");

    const fetch403: typeof fetch = async () => new Response("rate limited", { status: 403 });
    await expect(
      ingestSources({ notesPath, repoUrl: "owner/repo", fetchImpl: fetch403 }),
    ).rejects.toSatisfy((err: unknown) => {
      return (
        err instanceof IngestError &&
        err.code === "GITHUB_RATE_LIMITED" &&
        err.suggestion.includes("GITHUB_TOKEN")
      );
    });

    const fetch404: typeof fetch = async () => new Response("not found", { status: 404 });
    await expect(
      ingestSources({ notesPath, repoUrl: "owner/missing", fetchImpl: fetch404 }),
    ).rejects.toSatisfy((err: unknown) => {
      return (
        err instanceof IngestError &&
        err.code === "GITHUB_NOT_FOUND" &&
        err.suggestion.includes("GITHUB_TOKEN")
      );
    });

    await expect(
      ingestSources({ notesPath: path.join(dir, "nope.md"), repoUrl: "owner/repo" }),
    ).rejects.toSatisfy(
      (err: unknown) => err instanceof IngestError && err.code === "NOTES_NOT_FOUND",
    );
  });
});
