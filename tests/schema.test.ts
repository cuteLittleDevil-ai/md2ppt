import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  DeckIRSchema,
  type Outline,
  OutlineSchema,
  detectAndParseDocument,
  formatZodError,
} from "../src/schema/index.js";

const mockDeckPath = path.resolve(process.cwd(), "examples/mock-deck.json");
const mockDeckJson = JSON.parse(readFileSync(mockDeckPath, "utf-8"));

function createValidOutline(): Outline {
  return {
    schemaVersion: "1.0" as const,
    kind: "outline" as const,
    title: "Zod 实战与工程实践",
    subtitle: "用 TypeScript 优先的 Schema 校验消除运行时隐患",
    language: "zh" as const,
    author: "陈懂",
    date: "2026-12",
    repoSummary: {
      fullName: "colinhacks/zod",
      url: "https://github.com/colinhacks/zod",
      stars: 35000,
      forks: 1200,
      language: "TypeScript",
      license: "MIT",
      description: "TypeScript-first schema validation with static type inference",
      topics: ["typescript", "validation"],
    },
    slides: [
      {
        index: 1,
        role: "cover",
        layout: "cover" as const,
        title: "Zod 类型安全校验实战",
        keyPoints: ["从运行时校验切入", "展示 Stars 与 TS 生态地位"],
        sourceRefs: ["userNotes:intro", "repoMeta:stars"],
      },
      {
        index: 2,
        role: "features",
        layout: "bento-cards" as const,
        sectionLabel: "CORE",
        title: "为什么团队选择 Zod",
        keyPoints: ["零依赖", "自动推导类型", "友好错误路径"],
        sourceRefs: ["userNotes:why-zod", "readme:Features"],
      },
      {
        index: 3,
        role: "conclusion",
        layout: "takeaway-cta" as const,
        sectionLabel: "CTA",
        title: "落地建议与实践清单",
        keyPoints: ["先从 API 边界接入", "搭配 CLI 校验环境变量"],
        sourceRefs: ["userNotes:summary", "repoMeta:htmlUrl"],
      },
    ],
  };
}

describe("OutlineSchema & DeckIRSchema", () => {
  it("validates examples/mock-deck.json covering all 8 layouts", () => {
    const parsed = DeckIRSchema.safeParse(mockDeckJson);
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const layouts = new Set(parsed.data.slides.map((s) => s.layout));
    expect(layouts.size).toBe(8);
    expect(parsed.data.slides.every((s) => s.speakerNotes.length >= 10)).toBe(true);
  });

  it("validates a well-formed Outline", () => {
    const outline = createValidOutline();
    const parsed = OutlineSchema.safeParse(outline);
    expect(parsed.success).toBe(true);
  });

  it("rejects Outline whose first/last slide layouts violate cover/takeaway-cta rules", () => {
    const outline = createValidOutline();
    const first = outline.slides[0];
    const last = outline.slides[2];
    if (!first || !last) throw new Error("expected fixture slides");
    outline.slides[0] = { ...first, layout: "section" };
    outline.slides[2] = { ...last, layout: "bento-cards" };

    const parsed = OutlineSchema.safeParse(outline);
    expect(parsed.success).toBe(false);
    if (parsed.success) return;

    const formatted = formatZodError(parsed.error);
    expect(formatted).toContain("slides.0.layout");
    expect(formatted).toContain("slides.2.layout");
  });

  it("rejects over-budget title, bento-cards body, and code-demo line count with exact paths", () => {
    const broken = structuredClone(mockDeckJson);
    broken.slides[0].title = "这是一个故意超过二十八个字符长度限制的超级长主标题文本测试案例";
    broken.slides[3].cards[0].body =
      "这段卡片正文故意写得非常非常长，用来测试超过六十个字符硬性预算限制时是否会精准报错并返回完整的字段路径信息，从而帮助大模型在自动纠错重试阶段精准压缩文本。";
    broken.slides[5].code.snippet = Array.from(
      { length: 16 },
      (_, i) => `const x${i} = ${i};`,
    ).join("\n");

    const parsed = DeckIRSchema.safeParse(broken);
    expect(parsed.success).toBe(false);
    if (parsed.success) return;

    const formatted = formatZodError(parsed.error);
    expect(formatted).toContain("slides.0.title");
    expect(formatted).toContain("slides.3.cards.0.body");
    expect(formatted).toContain("slides.5.code.snippet");
  });

  it("rejects invalid layout name in DeckIR", () => {
    const broken = structuredClone(mockDeckJson);
    broken.slides[1].layout = "freeform-grid";

    const parsed = DeckIRSchema.safeParse(broken);
    expect(parsed.success).toBe(false);
    if (parsed.success) return;

    const formatted = formatZodError(parsed.error);
    expect(formatted).toContain("slides.1.layout");
  });

  it("rejects bento-cards with fewer than 3 cards and diagram-focus missing both image and flowNodes", () => {
    const broken = structuredClone(mockDeckJson);
    broken.slides[3].cards = broken.slides[3].cards.slice(0, 2);
    broken.slides[6].diagram = {};

    const parsed = DeckIRSchema.safeParse(broken);
    expect(parsed.success).toBe(false);
    if (parsed.success) return;

    const formatted = formatZodError(parsed.error);
    expect(formatted).toContain("slides.3.cards");
    expect(formatted).toContain("slides.6.diagram");
  });

  it("detects DeckIR vs Outline automatically via detectAndParseDocument", () => {
    const deckDoc = detectAndParseDocument(mockDeckJson);
    expect(deckDoc.type).toBe("deck");

    const outlineDoc = detectAndParseDocument(createValidOutline());
    expect(outlineDoc.type).toBe("outline");
  });

  it("enforces per-slide typography hygiene: no trailing periods, no manual bullet prefixes, balanced compare columns", () => {
    const broken = structuredClone(mockDeckJson);
    broken.slides[0].title = "标题结尾不能带句号。";
    broken.slides[7].left.items[0] = "1. 不要手动加编号前缀";
    broken.slides[7].right.items = ["只留一条导致左右严重失衡"];

    const parsed = DeckIRSchema.safeParse(broken);
    expect(parsed.success).toBe(false);
    if (parsed.success) return;

    const formatted = formatZodError(parsed.error);
    expect(formatted).toContain("slides.0.title");
    expect(formatted).toContain("trailing period");
    expect(formatted).toContain("slides.7.left.items.0");
    expect(formatted).toContain("manual bullet or numbering");
    expect(formatted).toContain("slides.7.right.items");
    expect(formatted).toContain("visually balanced");
  });

  it("rejects mechanical prefixes like SYS //, 01 //, and leading-zero numbers in labels/tags", () => {
    const broken = structuredClone(mockDeckJson);
    broken.slides[0].tagline = "SYS // OPEN SOURCE";
    broken.slides[1].sectionLabel = "01 // PROBLEM";
    broken.slides[3].cards[0].tag = "02 CORE";
    broken.slides[2].callout =
      "这是一句故意写得非常非常长用来测试超过三十六个视觉字预算上限的底部金句文案超限测试";

    const parsed = DeckIRSchema.safeParse(broken);
    expect(parsed.success).toBe(false);
    if (parsed.success) return;

    const formatted = formatZodError(parsed.error);
    expect(formatted).toContain("slides.0.tagline");
    expect(formatted).toContain("slides.1.sectionLabel");
    expect(formatted).toContain("slides.3.cards.0.tag");
    expect(formatted).toContain("slides.2.callout");
    expect(formatted).toContain("mechanical prefixes");
  });

  it("requires at least 2 section dividers on 8+ slide Outlines and forbids consecutive sections", () => {
    const base = createValidOutline();
    const coverSlide = base.slides[0];
    const ctaSlide = base.slides[2];
    if (!coverSlide || !ctaSlide) throw new Error("expected fixture slides");

    const eightSlideSingleSection = {
      ...base,
      slides: [
        coverSlide,
        {
          index: 2,
          role: "section",
          layout: "section" as const,
          title: "唯一章节",
          keyPoints: ["背景"],
          sourceRefs: ["userNotes:intro"],
        },
        ...Array.from({ length: 5 }, (_, idx) => ({
          index: idx + 3,
          role: "features",
          layout: "bento-cards" as const,
          title: `正文页 ${idx + 1}`,
          keyPoints: ["要点"],
          sourceRefs: ["readme:Features"],
        })),
        { ...ctaSlide, index: 8 },
      ],
    };

    const parsed = OutlineSchema.safeParse(eightSlideSingleSection);
    expect(parsed.success).toBe(false);
    if (parsed.success) return;
    expect(formatZodError(parsed.error)).toContain('at least 2 "section"');
  });
});
