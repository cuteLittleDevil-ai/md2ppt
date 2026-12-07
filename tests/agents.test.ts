import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  AgentValidationError,
  type LLMClient,
  type LLMMessage,
  composeDeck,
  generateOutline,
  normalizeOpenAIBaseUrl,
} from "../src/agents/index.js";
import type { Outline, SourceContext } from "../src/schema/index.js";

const mockDeckPath = path.resolve(process.cwd(), "examples/mock-deck.json");
const mockDeckJson = JSON.parse(readFileSync(mockDeckPath, "utf-8"));

const sampleSourceContext: SourceContext = {
  userNotes: {
    filePath: "/tmp/notes.md",
    rawMarkdown: "# 为什么用 md2ppt\n\n核心解决开发者做技术分享排版痛点。",
    bodyMarkdown: "# 为什么用 md2ppt\n\n核心解决开发者做技术分享排版痛点。",
    frontmatter: { author: "陈懂", date: "2026-12" },
    sections: [
      { heading: "为什么用 md2ppt", level: 1, content: "核心解决开发者做技术分享排版痛点。" },
    ],
    detectedLanguage: "zh",
  },
  repoMeta: {
    owner: "chendon",
    repo: "md2ppt",
    fullName: "chendon/md2ppt",
    description: "CLI for converting Markdown + GitHub repo into sci-fi PPTX",
    stars: 2400,
    forks: 180,
    language: "TypeScript",
    license: "MIT",
    topics: ["cli", "pptx", "ai"],
    defaultBranch: "main",
    htmlUrl: "https://github.com/chendon/md2ppt",
  },
  readme: {
    source: "local",
    cleanedMarkdown: "# md2ppt\nInstall via pnpm.",
    sections: [{ heading: "md2ppt", level: 1, content: "Install via pnpm." }],
    codeBlocks: [
      { language: "bash", code: "md2ppt generate --notes a.md --repo o/r", section: "Quickstart" },
    ],
    images: [],
  },
};

const validOutline: Outline = {
  schemaVersion: "1.0",
  kind: "outline",
  title: "md2ppt 技术架构拆解",
  subtitle: "用固定版式与 Zod 约束解决大模型排版漂移",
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
    description: "CLI for converting Markdown + GitHub repo into sci-fi PPTX",
    topics: ["cli", "pptx"],
  },
  slides: [
    {
      index: 1,
      role: "cover",
      layout: "cover",
      title: "md2ppt：开源项目演讲引擎",
      keyPoints: ["个人大纲为主线", "零浏览器依赖"],
      sourceRefs: ["userNotes:为什么用 md2ppt", "repoMeta:stars"],
    },
    {
      index: 2,
      role: "quickstart",
      layout: "code-demo",
      sectionLabel: "01 // DEMO",
      title: "一条命令完成渲染",
      keyPoints: ["展示 generate 命令", "展示离线 render 命令"],
      sourceRefs: ["readme:Quickstart"],
    },
    {
      index: 3,
      role: "takeaway",
      layout: "takeaway-cta",
      sectionLabel: "02 // CTA",
      title: "立刻上手体验",
      keyPoints: ["先跑 mock-deck", "再接常用模型"],
      sourceRefs: ["userNotes:为什么用 md2ppt", "repoMeta:htmlUrl"],
    },
  ],
};

class SequenceMockLLM implements LLMClient {
  private index = 0;
  readonly receivedMessages: LLMMessage[][] = [];

  constructor(private readonly responses: string[]) {}

  async completeJson(messages: LLMMessage[]): Promise<string> {
    this.receivedMessages.push([...messages]);
    const resp = this.responses[this.index] ?? this.responses[this.responses.length - 1] ?? "";
    this.index += 1;
    return resp;
  }
}

describe("Outline Agent", () => {
  it("parses a valid Outline on the first attempt", async () => {
    const mock = new SequenceMockLLM([`\`\`\`json\n${JSON.stringify(validOutline)}\n\`\`\``]);
    const { outline, attempts } = await generateOutline(mock, sampleSourceContext);

    expect(attempts).toBe(1);
    expect(outline.slides).toHaveLength(3);
    expect(outline.slides[0]?.layout).toBe("cover");
    expect(outline.slides[2]?.layout).toBe("takeaway-cta");
  });

  it("retries up to 2 times with Zod errors and recovers on the 3rd attempt", async () => {
    const badJson = "{not valid json";
    const badSchema = structuredClone(validOutline);
    if (badSchema.slides[0]) {
      badSchema.slides[0].layout = "section";
    }

    const retries: number[] = [];
    const mock = new SequenceMockLLM([
      badJson,
      JSON.stringify(badSchema),
      JSON.stringify(validOutline),
    ]);

    const { outline, attempts } = await generateOutline(mock, sampleSourceContext, {
      onRetry: (attempt) => retries.push(attempt),
    });

    expect(attempts).toBe(3);
    expect(retries).toEqual([1, 2]);
    expect(outline.title).toBe(validOutline.title);
    // Ensure Zod field error path was passed back to the model on retry 2
    const thirdCallMessages = mock.receivedMessages[2] ?? [];
    const lastUserMessage = thirdCallMessages[thirdCallMessages.length - 1]?.content ?? "";
    expect(lastUserMessage).toContain("slides.0.layout");
  });

  it("throws AgentValidationError after exhausting 2 retries", async () => {
    const badSchema = structuredClone(validOutline);
    if (badSchema.slides[0]) {
      badSchema.slides[0].title =
        "这是一个故意超过二十八个字符长度限制的超级长标题用来触发校验失败";
    }

    const mock = new SequenceMockLLM([
      JSON.stringify(badSchema),
      JSON.stringify(badSchema),
      JSON.stringify(badSchema),
    ]);

    await expect(generateOutline(mock, sampleSourceContext)).rejects.toSatisfy((err: unknown) => {
      return (
        err instanceof AgentValidationError &&
        err.attempts === 3 &&
        err.validationDetails.includes("slides.0.title")
      );
    });
  });
});

describe("Composer Agent", () => {
  it("recovers from over-budget DeckIR via retry and preserves speakerNotes on every slide", async () => {
    const overBudgetDeck = structuredClone(mockDeckJson);
    overBudgetDeck.slides[4].code.snippet = Array.from({ length: 18 }, (_, i) => `echo ${i}`).join(
      "\n",
    );

    const mock = new SequenceMockLLM([
      JSON.stringify(overBudgetDeck),
      JSON.stringify(mockDeckJson),
    ]);

    const { deck, attempts } = await composeDeck(mock, validOutline, sampleSourceContext);

    expect(attempts).toBe(2);
    expect(deck.slides).toHaveLength(8);
    expect(deck.slides.every((s) => s.speakerNotes.length >= 10)).toBe(true);

    const secondCall = mock.receivedMessages[1] ?? [];
    expect(secondCall[secondCall.length - 1]?.content).toContain("slides.4.code.snippet");
  });

  it("normalizes accidental /chat/completions suffix in OPENAI_BASE_URL", () => {
    expect(normalizeOpenAIBaseUrl("https://api.deepseek.com/chat/completions")).toBe(
      "https://api.deepseek.com",
    );
    expect(normalizeOpenAIBaseUrl("https://api.openai.com/v1/chat/completions/")).toBe(
      "https://api.openai.com/v1",
    );
    expect(normalizeOpenAIBaseUrl("https://api.deepseek.com/")).toBe("https://api.deepseek.com");
  });
});
