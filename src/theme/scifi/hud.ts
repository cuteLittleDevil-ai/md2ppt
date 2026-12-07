import type { PptxSlide } from "../../render/pptx-types.js";
import { SCIFI_CANVAS, SCIFI_COLORS, type SciFiFonts } from "./tokens.js";

export function applySciFiBackground(slide: PptxSlide): void {
  slide.background = { color: SCIFI_COLORS.bg };

  // Subtle decorative horizontal telemetry rules
  slide.addShape("rect", {
    x: 0,
    y: 0,
    w: SCIFI_CANVAS.width,
    h: 0.04,
    fill: { color: SCIFI_COLORS.cyan },
    line: { type: "none" },
  });

  // Subtle ambient background glow rectangles (low transparency)
  slide.addShape("rect", {
    x: 9.8,
    y: 0.04,
    w: 3.533,
    h: 2.2,
    fill: { color: SCIFI_COLORS.purple, transparency: 94 },
    line: { type: "none" },
  });

  slide.addShape("rect", {
    x: 0,
    y: 5.5,
    w: 4.2,
    h: 2.0,
    fill: { color: SCIFI_COLORS.cyan, transparency: 95 },
    line: { type: "none" },
  });

  drawCornerBrackets(slide, 0.28, 0.22, SCIFI_CANVAS.width - 0.56, SCIFI_CANVAS.height - 0.44);
}

export function drawCornerBrackets(
  slide: PptxSlide,
  x: number,
  y: number,
  w: number,
  h: number,
  size = 0.22,
  color: string = SCIFI_COLORS.cyan,
): void {
  const thickness = 0.025;
  const line = { type: "none" as const };
  const fill = { color, transparency: 35 };

  // Top-left
  slide.addShape("rect", { x, y, w: size, h: thickness, fill, line });
  slide.addShape("rect", { x, y, w: thickness, h: size, fill, line });

  // Top-right
  slide.addShape("rect", { x: x + w - size, y, w: size, h: thickness, fill, line });
  slide.addShape("rect", { x: x + w - thickness, y, w: thickness, h: size, fill, line });

  // Bottom-left
  slide.addShape("rect", { x, y: y + h - thickness, w: size, h: thickness, fill, line });
  slide.addShape("rect", { x, y: y + h - size, w: thickness, h: size, fill, line });

  // Bottom-right
  slide.addShape("rect", {
    x: x + w - size,
    y: y + h - thickness,
    w: size,
    h: thickness,
    fill,
    line,
  });
  slide.addShape("rect", {
    x: x + w - thickness,
    y: y + h - size,
    w: thickness,
    h: size,
    fill,
    line,
  });
}

export function drawSlideHeader(
  slide: PptxSlide,
  opts: {
    sectionLabel?: string;
    title: string;
    subtitle?: string;
    fonts: SciFiFonts;
  },
): void {
  const { sectionLabel, title, subtitle, fonts } = opts;

  if (sectionLabel) {
    slide.addText(sectionLabel.toUpperCase(), {
      x: SCIFI_CANVAS.marginX,
      y: 0.38,
      w: 7.5,
      h: 0.28,
      fontFace: fonts.mono,
      fontSize: 10.5,
      bold: true,
      color: SCIFI_COLORS.cyan,
      charSpacing: 1.5,
      margin: 0,
    });
  }

  slide.addText(title, {
    x: SCIFI_CANVAS.marginX,
    y: 0.68,
    w: SCIFI_CANVAS.contentWidth,
    h: 0.54,
    fontFace: fonts.heading,
    fontSize: 27,
    bold: true,
    color: SCIFI_COLORS.textPrimary,
    margin: 0,
    valign: "middle",
  });

  if (subtitle) {
    slide.addText(subtitle, {
      x: SCIFI_CANVAS.marginX,
      y: 1.24,
      w: SCIFI_CANVAS.contentWidth,
      h: 0.34,
      fontFace: fonts.body,
      fontSize: 13.5,
      color: SCIFI_COLORS.textSecondary,
      margin: 0,
      valign: "middle",
    });
  }

  // Divider accent bar
  slide.addShape("rect", {
    x: SCIFI_CANVAS.marginX,
    y: 1.68,
    w: 1.35,
    h: 0.035,
    fill: { color: SCIFI_COLORS.cyan },
    line: { type: "none" },
  });
  slide.addShape("rect", {
    x: SCIFI_CANVAS.marginX + 1.4,
    y: 1.69,
    w: SCIFI_CANVAS.contentWidth - 1.4,
    h: 0.015,
    fill: { color: SCIFI_COLORS.border },
    line: { type: "none" },
  });
}

export function drawSlideFooter(
  slide: PptxSlide,
  opts: {
    slideIndex: number;
    totalSlides: number;
    repoFullName: string;
    fonts: SciFiFonts;
  },
): void {
  const { slideIndex, totalSlides, repoFullName, fonts } = opts;
  const current = String(slideIndex + 1).padStart(2, "0");
  const total = String(totalSlides).padStart(2, "0");

  slide.addShape("rect", {
    x: SCIFI_CANVAS.marginX,
    y: 6.88,
    w: SCIFI_CANVAS.contentWidth,
    h: 0.012,
    fill: { color: SCIFI_COLORS.border },
    line: { type: "none" },
  });

  slide.addText(`SYS // ${repoFullName.toUpperCase()}`, {
    x: SCIFI_CANVAS.marginX,
    y: SCIFI_CANVAS.footerY,
    w: 6.5,
    h: 0.28,
    fontFace: fonts.mono,
    fontSize: 9.5,
    color: SCIFI_COLORS.textMuted,
    margin: 0,
  });

  slide.addText(`${current} / ${total}`, {
    x: SCIFI_CANVAS.width - SCIFI_CANVAS.marginX - 1.8,
    y: SCIFI_CANVAS.footerY,
    w: 1.8,
    h: 0.28,
    fontFace: fonts.mono,
    fontSize: 10.5,
    bold: true,
    color: SCIFI_COLORS.cyan,
    align: "right",
    margin: 0,
  });
}

export function drawSciFiCard(
  slide: PptxSlide,
  opts: {
    x: number;
    y: number;
    w: number;
    h: number;
    accentColor?: string;
    fillColor?: string;
    borderColor?: string;
    topAccent?: boolean;
    leftAccent?: boolean;
  },
): void {
  const {
    x,
    y,
    w,
    h,
    accentColor = SCIFI_COLORS.cyan,
    fillColor = SCIFI_COLORS.surface,
    borderColor = SCIFI_COLORS.border,
    topAccent = true,
    leftAccent = false,
  } = opts;

  slide.addShape("roundRect", {
    x,
    y,
    w,
    h,
    rectRadius: 0.08,
    fill: { color: fillColor },
    line: { color: borderColor, width: 1 },
  });

  if (topAccent) {
    slide.addShape("rect", {
      x: x + 0.08,
      y: y + 0.01,
      w: w - 0.16,
      h: 0.045,
      fill: { color: accentColor },
      line: { type: "none" },
    });
  }

  if (leftAccent) {
    slide.addShape("rect", {
      x: x + 0.01,
      y: y + 0.12,
      w: 0.05,
      h: h - 0.24,
      fill: { color: accentColor },
      line: { type: "none" },
    });
  }
}
