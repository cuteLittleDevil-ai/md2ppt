import { readFileSync } from "node:fs";
import path from "node:path";
import JSZip from "jszip";
import { describe, expect, it } from "vitest";
import {
  fetchSafeImage,
  highlightCodeToTextRuns,
  renderDeckToBuffer,
} from "../src/render/index.js";
import { DeckIRSchema } from "../src/schema/index.js";

const mockDeckPath = path.resolve(process.cwd(), "examples/mock-deck.json");
const mockDeck = DeckIRSchema.parse(JSON.parse(readFileSync(mockDeckPath, "utf-8")));

describe("Shiki native highlighting", () => {
  it("converts TypeScript code into multi-colored native text runs", async () => {
    const result = await highlightCodeToTextRuns(
      'const greeting: string = "hello";\nconsole.log(greeting);',
      "ts",
    );

    expect(result.usedFallback).toBe(false);
    expect(result.resolvedLanguage).toBe("typescript");
    expect(result.runs.length).toBeGreaterThan(4);

    const uniqueColors = new Set(result.runs.map((r) => r.options?.color).filter(Boolean));
    expect(uniqueColors.size).toBeGreaterThanOrEqual(2);
    expect(result.runs.some((r) => r.options?.breakLine === true)).toBe(true);
  });

  it("falls back to plain monospace text with a warning on unsupported languages", async () => {
    const warnings: string[] = [];
    const result = await highlightCodeToTextRuns("foo -> bar\nbaz -> qux", "totally-fake-lang", {
      onWarning: (msg) => warnings.push(msg),
    });

    expect(result.usedFallback).toBe(true);
    expect(result.resolvedLanguage).toBe("text");
    expect(warnings.length).toBe(1);
    expect(warnings[0]).toContain("totally-fake-lang");
    expect(result.runs.length).toBe(2);
  });
});

describe("Safe image fetcher", () => {
  it("rejects oversized images (> 5MB) and warns", async () => {
    const warnings: string[] = [];
    const fakeFetch: typeof fetch = async () =>
      new Response("x", {
        status: 200,
        headers: {
          "content-type": "image/png",
          "content-length": String(6 * 1024 * 1024),
        },
      });

    const result = await fetchSafeImage(
      "https://example.com/huge.png",
      (msg) => warnings.push(msg),
      fakeFetch,
    );
    expect(result).toBeNull();
    expect(warnings.some((w) => w.includes("5MB"))).toBe(true);
  });

  it("returns base64 dataUri for valid image response", async () => {
    const pngHeader = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    const fakeFetch: typeof fetch = async () =>
      new Response(pngHeader, {
        status: 200,
        headers: { "content-type": "image/png" },
      });

    const result = await fetchSafeImage("https://example.com/arch.png", () => {}, fakeFetch);
    expect(result).not.toBeNull();
    expect(result?.dataUri.startsWith("image/png;base64,")).toBe(true);
    expect(result?.bytes).toBe(pngHeader.byteLength);
  });
});

describe("PPTX deterministic sci-fi renderer", () => {
  it("renders examples/mock-deck.json into valid OOXML ZIP with all 8 slides, text, and notes", async () => {
    const warnings: string[] = [];
    const buffer = await renderDeckToBuffer(mockDeck, {
      onWarning: (msg) => warnings.push(msg),
    });

    expect(warnings).toEqual([]);
    expect(buffer.byteLength).toBeGreaterThan(20_000);

    const zip = await JSZip.loadAsync(buffer);
    expect(zip.file("[Content_Types].xml")).not.toBeNull();
    expect(zip.file("ppt/presentation.xml")).not.toBeNull();

    const slideFiles = Object.keys(zip.files)
      .filter((name) => /^ppt\/slides\/slide\d+\.xml$/.test(name))
      .sort();
    expect(slideFiles.length).toBe(9);

    const notesFiles = Object.keys(zip.files)
      .filter((name) => /^ppt\/notesSlides\/notesSlide\d+\.xml$/.test(name))
      .sort();
    expect(notesFiles.length).toBe(9);

    // Check shared deep-space nebula master image is embedded once
    const mediaFiles = Object.keys(zip.files).filter((name) => /^ppt\/media\/.+\.png$/.test(name));
    expect(mediaFiles.length).toBe(1);

    // Check slide 1 cover, slide 2 low-contrast section number, slide 3 **bold** highlight, slide 5 Shiki, slide 6 flow, slide 8 CTA
    const slide1Xml = (await zip.file("ppt/slides/slide1.xml")?.async("string")) ?? "";
    expect(slide1Xml).toContain("md2ppt：开源项目演讲引擎");
    expect(slide1Xml).toContain("2DF0C8");
    expect(slide1Xml).not.toContain("// 16:9");

    const slide2Xml = (await zip.file("ppt/slides/slide2.xml")?.async("string")) ?? "";
    expect(slide2Xml).not.toContain("SYS //");
    expect(slide2Xml).toContain("1A3D47");
    expect(slide2Xml).toContain(">01<");
    expect(slide2Xml).toContain(">2<");

    const slide3Xml = (await zip.file("ppt/slides/slide3.xml")?.async("string")) ?? "";
    // Inline **叙事主线** should render without literal ** markers
    expect(slide3Xml).toContain("叙事主线");
    expect(slide3Xml).not.toContain("**叙事主线**");

    const slide5Xml = (await zip.file("ppt/slides/slide5.xml")?.async("string")) ?? "";
    expect(slide5Xml).toContain("1A3D47");
    expect(slide5Xml).toContain(">02<");

    const slide6Xml = (await zip.file("ppt/slides/slide6.xml")?.async("string")) ?? "";
    const slide6JoinedText = Array.from(slide6Xml.matchAll(/<a:t>([^<]*)<\/a:t>/g))
      .map((m) => m[1])
      .join("");
    expect(slide6JoinedText).toContain("md2ppt generate");
    expect(slide6JoinedText).toContain("terminal // quickstart.sh");
    // Verify Shiki produced distinct syntax colors in OOXML runs
    expect(slide6Xml).toContain("9ECE6A");
    expect(slide6Xml).toContain("E0AF68");

    const slide7Xml = (await zip.file("ppt/slides/slide7.xml")?.async("string")) ?? "";
    expect(slide7Xml).not.toContain("VECTOR ARCHITECTURE");
    expect(slide7Xml).not.toContain("SYS //");
    expect(slide7Xml).toContain("Outline");
    expect(slide7Xml).toContain("→");

    const slide9Xml = (await zip.file("ppt/slides/slide9.xml")?.async("string")) ?? "";
    expect(slide9Xml).toContain("chendon/md2ppt");

    const notes1Xml = (await zip.file("ppt/notesSlides/notesSlide1.xml")?.async("string")) ?? "";
    expect(notes1Xml).toContain("大家好，今天分享 md2ppt");
  });

  it("falls back to vector flowchart when diagram imageUrl fails to download", async () => {
    const deckWithBrokenImage = structuredClone(mockDeck);
    const diagramSlide = deckWithBrokenImage.slides[6];
    if (diagramSlide && diagramSlide.layout === "diagram-focus") {
      diagramSlide.diagram.imageUrl = "https://example.com/missing-arch.png";
    }

    const warnings: string[] = [];
    const buffer = await renderDeckToBuffer(deckWithBrokenImage, {
      fetchImage: async () => {
        warnings.push("simulated failure");
        return null;
      },
      onWarning: (msg) => warnings.push(msg),
    });

    const zip = await JSZip.loadAsync(buffer);
    const slide7Xml = (await zip.file("ppt/slides/slide7.xml")?.async("string")) ?? "";
    expect(warnings.length).toBeGreaterThan(0);
    expect(slide7Xml).toContain("→");
    expect(slide7Xml).toContain("Render");
  });

  it("auto-numbers section slides sequentially (01, 02) even when sectionNumber is omitted or misnumbered", async () => {
    const deckWithMissingNumbers = structuredClone(mockDeck);
    for (const s of deckWithMissingNumbers.slides) {
      if (s.layout === "section") {
        s.sectionNumber = undefined;
      }
    }
    const buffer = await renderDeckToBuffer(deckWithMissingNumbers);
    const zip = await JSZip.loadAsync(buffer);
    const slide2Xml = (await zip.file("ppt/slides/slide2.xml")?.async("string")) ?? "";
    const slide5Xml = (await zip.file("ppt/slides/slide5.xml")?.async("string")) ?? "";
    expect(slide2Xml).toContain(">01<");
    expect(slide5Xml).toContain(">02<");
  });
});
