import type { PptxSlide, PptxTextProps } from "../../render/pptx-types.js";
import { visualLength } from "../../schema/index.js";
import { SCIFI_CANVAS, SCIFI_COLORS, type SciFiFonts } from "./tokens.js";

const PURE_ASCII_REGEX = /^[\x20-\x7E]+$/;

/**
 * Only uppercases pure ASCII HUD tags so mixed Chinese/unit tokens like "10w+" stay natural.
 */
export function formatHudLabel(text: string): string {
  const trimmed = text.trim();
  return PURE_ASCII_REGEX.test(trimmed) ? trimmed.toUpperCase() : trimmed;
}

/**
 * Deterministically scales down font size when visual text width approaches the container limit.
 */
export function fitFontSize(
  text: string,
  boxWidthIn: number,
  basePt: number,
  minPt: number,
  maxLines = 1,
): number {
  const vLen = visualLength(text);
  if (vLen <= 0 || boxWidthIn <= 0) return basePt;

  const maxWidthPt = boxWidthIn * 72 * maxLines * 0.94;
  const requiredPt = maxWidthPt / (vLen * 1.06);
  return Math.min(basePt, Math.max(minPt, Math.floor(requiredPt * 2) / 2));
}

/**
 * Parses inline **bold keyword** syntax into PptxGenJS native TextProps runs,
 * rendering highlighted phrases in crisp pure white bold while keeping surrounding prose calm gray.
 */
export function parseRichTextRuns(
  text: string,
  options: {
    fontFace: string;
    fontSize: number;
    baseColor?: string;
    boldColor?: string;
  },
): PptxTextProps[] {
  const baseColor = options.baseColor ?? SCIFI_COLORS.textBody;
  const boldColor = options.boldColor ?? SCIFI_COLORS.textPrimary;
  const lines = text.replace(/\r\n/g, "\n").split("\n");
  const runs: PptxTextProps[] = [];

  lines.forEach((line, lineIdx) => {
    const isLastLine = lineIdx === lines.length - 1;
    const segments = line.split(/(\*\*[^*]+\*\*)/g).filter((s) => s.length > 0);

    if (segments.length === 0) {
      runs.push({
        text: " ",
        options: {
          fontFace: options.fontFace,
          fontSize: options.fontSize,
          color: baseColor,
          breakLine: !isLastLine,
        },
      });
      return;
    }

    segments.forEach((seg, segIdx) => {
      const isLastSeg = segIdx === segments.length - 1;
      const isBold = seg.startsWith("**") && seg.endsWith("**") && seg.length > 4;
      const content = isBold ? seg.slice(2, -2) : seg;
      runs.push({
        text: content,
        options: {
          fontFace: options.fontFace,
          fontSize: options.fontSize,
          color: isBold ? boldColor : baseColor,
          bold: isBold,
          breakLine: isLastSeg && !isLastLine,
        },
      });
    });
  });

  return runs;
}

export function drawSlideHeader(
  slide: PptxSlide,
  opts: {
    title: string;
    subtitle?: string;
    fonts: SciFiFonts;
  },
): void {
  const { title, subtitle, fonts } = opts;

  const titleSize = fitFontSize(title, SCIFI_CANVAS.contentWidth, 34, 24, 1);
  slide.addText(title, {
    x: SCIFI_CANVAS.marginX,
    y: 0.54,
    w: SCIFI_CANVAS.contentWidth,
    h: 0.68,
    fontFace: fonts.heading,
    fontSize: titleSize,
    bold: true,
    color: SCIFI_COLORS.mint,
    margin: 0,
    valign: "middle",
  });

  if (subtitle) {
    const subSize = fitFontSize(subtitle, SCIFI_CANVAS.contentWidth, 16, 13, 1);
    slide.addText(subtitle, {
      x: SCIFI_CANVAS.marginX,
      y: 1.28,
      w: SCIFI_CANVAS.contentWidth,
      h: 0.42,
      fontFace: fonts.body,
      fontSize: subSize,
      color: SCIFI_COLORS.textSecondary,
      margin: 0,
      valign: "middle",
    });
  }
}

export function drawSlideFooter(
  slide: PptxSlide,
  opts: {
    slideIndex: number;
    fonts: SciFiFonts;
  },
): void {
  slide.addText(String(opts.slideIndex + 1), {
    x: SCIFI_CANVAS.width - 0.9,
    y: SCIFI_CANVAS.footerY,
    w: 0.55,
    h: 0.28,
    fontFace: opts.fonts.mono,
    fontSize: 10,
    color: SCIFI_COLORS.textMuted,
    align: "right",
    margin: 0,
  });
}

export function drawBottomCallout(
  slide: PptxSlide,
  text: string,
  fonts: SciFiFonts,
  y: number = SCIFI_CANVAS.calloutY,
): void {
  const x = SCIFI_CANVAS.marginX;
  const w = SCIFI_CANVAS.contentWidth;

  slide.addShape("rect", {
    x,
    y: y + 0.04,
    w: 0.04,
    h: 0.34,
    fill: { color: SCIFI_COLORS.mint },
    line: { type: "none" },
  });

  const fontSize = fitFontSize(text, w - 0.24, 14.5, 12, 1);
  slide.addText(
    parseRichTextRuns(text, {
      fontFace: fonts.body,
      fontSize,
      baseColor: SCIFI_COLORS.textBody,
      boldColor: SCIFI_COLORS.textPrimary,
    }),
    {
      x: x + 0.2,
      y,
      w: w - 0.2,
      h: 0.42,
      valign: "middle",
      margin: 0,
    },
  );
}

export function drawHairline(
  slide: PptxSlide,
  opts: { x: number; y: number; w: number; color?: string; h?: number },
): void {
  slide.addShape("rect", {
    x: opts.x,
    y: opts.y,
    w: opts.w,
    h: opts.h ?? 0.012,
    fill: { color: opts.color ?? SCIFI_COLORS.ruleLine },
    line: { type: "none" },
  });
}

export function drawGhostFrame(
  slide: PptxSlide,
  opts: {
    x: number;
    y: number;
    w: number;
    h: number;
    accentBorder?: boolean;
    leftMintRail?: boolean;
    fillTransparency?: number;
  },
): void {
  const { x, y, w, h, accentBorder = false, leftMintRail = false, fillTransparency = 52 } = opts;

  slide.addShape("roundRect", {
    x,
    y,
    w,
    h,
    rectRadius: 0.07,
    fill: { color: SCIFI_COLORS.surface, transparency: fillTransparency },
    line: {
      color: accentBorder ? SCIFI_COLORS.borderMint : SCIFI_COLORS.borderSubtle,
      width: accentBorder ? 1.1 : 0.75,
    },
  });

  if (leftMintRail) {
    slide.addShape("rect", {
      x: x + 0.01,
      y: y + 0.08,
      w: 0.045,
      h: h - 0.16,
      fill: { color: SCIFI_COLORS.mint },
      line: { type: "none" },
    });
  }
}
