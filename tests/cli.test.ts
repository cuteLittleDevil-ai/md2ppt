import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import JSZip from "jszip";
import { afterEach, describe, expect, it } from "vitest";
import type { LLMClient } from "../src/agents/index.js";
import { createProgram } from "../src/cli/index.js";
import type { Outline, SourceContext } from "../src/schema/index.js";

const mockDeckPath = path.resolve(process.cwd(), "examples/mock-deck.json");
const mockDeckJson = JSON.parse(readFileSync(mockDeckPath, "utf-8"));

const tempDirs: string[] = [];

function createTempDir(): string {
  const dir = mkdtempSync(path.join(os.tmpdir(), "md2ppt-cli-"));
  tempDirs.push(dir);
  return dir;
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir) rmSync(dir, { recursive: true, force: true });
  }
});

const stubSourceContext: SourceContext = {
  userNotes: {
    filePath: "/tmp/sample.md",
    rawMarkdown: "# Title\nContent",
    bodyMarkdown: "# Title\nContent",
    frontmatter: { author: "陈懂", date: "2026-12" },
    sections: [{ heading: "Title", level: 1, content: "Content" }],
    detectedLanguage: "zh",
  },
  repoMeta: {
    owner: "chendon",
    repo: "md2ppt",
    fullName: "chendon/md2ppt",
    description: "Sci-fi PPT generator CLI",
    stars: 2400,
    forks: 180,
    language: "TypeScript",
    license: "MIT",
    topics: ["pptx"],
    defaultBranch: "main",
    htmlUrl: "https://github.com/chendon/md2ppt",
  },
  readme: {
    source: "local",
    cleanedMarkdown: "# md2ppt",
    sections: [{ heading: "md2ppt", level: 1, content: "" }],
    codeBlocks: [],
    images: [],
  },
};

const stubOutline: Outline = {
  schemaVersion: "1.0",
  kind: "outline",
  title: "md2ppt 演进实践",
  subtitle: "确定性科幻风 PPT 渲染管线",
  language: "zh",
  author: "陈懂",
  date: "2026-12",
  repoSummary: {
    fullName: "chendon/md2ppt",
    url: "https://github.com/chendon/md2ppt",
    stars: 2400,
    forks: 180,
    language: "TypeScript",
    license: "MIT",
    description: "Sci-fi PPT generator CLI",
    topics: ["pptx"],
  },
  slides: [
    {
      index: 1,
      role: "cover",
      layout: "cover",
      title: "md2ppt：开源项目演讲引擎",
      keyPoints: ["个人主线融合仓库事实"],
      sourceRefs: ["userNotes:Title"],
    },
    {
      index: 2,
      role: "features",
      layout: "bento-cards",
      sectionLabel: "CORE",
      title: "核心能力",
      keyPoints: ["降噪", "校验", "原生渲染"],
      sourceRefs: ["readme:md2ppt"],
    },
    {
      index: 3,
      role: "cta",
      layout: "takeaway-cta",
      sectionLabel: "CTA",
      title: "立即试用",
      keyPoints: ["离线跑通 mock-deck"],
      sourceRefs: ["repoMeta:htmlUrl"],
    },
  ],
};

describe("md2ppt CLI", () => {
  it("renders examples/mock-deck.json offline end-to-end via render command", async () => {
    const dir = createTempDir();
    const outFile = path.join(dir, "offline.pptx");
    const logs: string[] = [];

    const program = createProgram({
      log: (msg) => logs.push(msg),
      warn: (msg) => logs.push(msg),
    });

    await program.parseAsync(["node", "md2ppt", "render", "--input", mockDeckPath, "-o", outFile]);

    expect(existsSync(outFile)).toBe(true);
    expect(logs.some((l) => l.includes("offline mode"))).toBe(true);
    expect(logs.some((l) => l.includes("Generated 8 slides"))).toBe(true);

    const zip = await JSZip.loadAsync(readFileSync(outFile));
    const slideFiles = Object.keys(zip.files).filter((f) => /^ppt\/slides\/slide\d+\.xml$/.test(f));
    expect(slideFiles).toHaveLength(8);
  });

  it("runs generate --keep-ir end-to-end and saves outline.json, deck.json, and .pptx", async () => {
    const dir = createTempDir();
    const outFile = path.join(dir, "generated.pptx");
    const logs: string[] = [];

    let call = 0;
    const mockLLM: LLMClient = {
      async completeJson() {
        call += 1;
        return call === 1 ? JSON.stringify(stubOutline) : JSON.stringify(mockDeckJson);
      },
    };

    const program = createProgram({
      createLLMClient: () => mockLLM,
      ingest: async () => stubSourceContext,
      log: (msg) => logs.push(msg),
      warn: (msg) => logs.push(msg),
    });

    await program.parseAsync([
      "node",
      "md2ppt",
      "generate",
      "--notes",
      "examples/sample-notes.md",
      "--repo",
      "chendon/md2ppt",
      "--keep-ir",
      "-o",
      outFile,
    ]);

    expect(existsSync(outFile)).toBe(true);
    expect(existsSync(path.join(dir, "outline.json"))).toBe(true);
    expect(existsSync(path.join(dir, "deck.json"))).toBe(true);
    expect(logs.some((l) => l.includes("[1/4] Ingest"))).toBe(true);
    expect(logs.some((l) => l.includes("[4/4] Render"))).toBe(true);
  });

  it("supports two-step outline -> render workflow automatically detecting Outline JSON", async () => {
    const dir = createTempDir();
    const outlineFile = path.join(dir, "edited-outline.json");
    const outFile = path.join(dir, "from-outline.pptx");
    writeFileSync(outlineFile, JSON.stringify(stubOutline, null, 2), "utf-8");

    const mockLLM: LLMClient = {
      async completeJson() {
        return JSON.stringify(mockDeckJson);
      },
    };

    const logs: string[] = [];
    const program = createProgram({
      createLLMClient: () => mockLLM,
      log: (msg) => logs.push(msg),
      warn: (msg) => logs.push(msg),
    });

    await program.parseAsync(["node", "md2ppt", "render", "--input", outlineFile, "-o", outFile]);

    expect(existsSync(outFile)).toBe(true);
    expect(logs.some((l) => l.includes("Detected Outline JSON"))).toBe(true);
  });

  it("creates a unique version+timestamp subdirectory under baseOutputDir on each default run", async () => {
    const baseDir = createTempDir();
    const fixedTime = new Date(2026, 11, 7, 15, 55, 30, 123);
    const logs1: string[] = [];
    const logs2: string[] = [];

    const program1 = createProgram({
      baseOutputDir: baseDir,
      now: () => fixedTime,
      log: (msg) => logs1.push(msg),
      warn: (msg) => logs1.push(msg),
    });
    await program1.parseAsync(["node", "md2ppt", "render", "--input", mockDeckPath]);

    const firstExpectedDir = path.join(baseDir, "v0.1.0-20261207-155530");
    expect(existsSync(path.join(firstExpectedDir, "md2ppt.pptx"))).toBe(true);

    // Second invocation within the same second still gets its own distinct subdirectory
    const program2 = createProgram({
      baseOutputDir: baseDir,
      now: () => fixedTime,
      log: (msg) => logs2.push(msg),
      warn: (msg) => logs2.push(msg),
    });
    await program2.parseAsync(["node", "md2ppt", "render", "--input", mockDeckPath]);

    const secondExpectedDir = path.join(baseDir, "v0.1.0-20261207-155530-123");
    expect(existsSync(path.join(secondExpectedDir, "md2ppt.pptx"))).toBe(true);
  });

  it("fails cleanly with clear error when OPENAI_API_KEY is missing on generate", async () => {
    const prevKey = process.env.OPENAI_API_KEY;
    process.env.OPENAI_API_KEY = "";
    try {
      const program = createProgram({ log: () => {}, warn: () => {} });
      await expect(
        program.parseAsync([
          "node",
          "md2ppt",
          "generate",
          "--notes",
          "examples/sample-notes.md",
          "--repo",
          "chendon/md2ppt",
        ]),
      ).rejects.toThrow("OPENAI_API_KEY");
    } finally {
      process.env.OPENAI_API_KEY = prevKey ?? "";
    }
  });
});
