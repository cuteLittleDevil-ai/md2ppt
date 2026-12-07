import { type ImageFetcher, fetchSafeImage } from "../../render/image-fetcher.js";
import type { PptxPresentation, PptxSlide } from "../../render/pptx-types.js";
import { highlightCodeToTextRuns } from "../../render/shiki-highlight.js";
import { drawVectorFlowDiagram, resolveFallbackFlowNodes } from "../../render/vector-flow.js";
import type {
  BentoCardsSlide,
  CodeDemoSlide,
  CompareSplitSlide,
  CoverSlide,
  DeckMeta,
  DeckSlide,
  DiagramFocusSlide,
  HeroMetricSlide,
  SectionSlide,
  TakeawayCtaSlide,
} from "../../schema/index.js";
import {
  applySciFiBackground,
  drawCornerBrackets,
  drawSciFiCard,
  drawSlideFooter,
  drawSlideHeader,
} from "./hud.js";
import { SCIFI_CANVAS, SCIFI_COLORS, type SciFiFonts } from "./tokens.js";

export interface SlideRenderContext {
  meta: DeckMeta;
  fonts: SciFiFonts;
  slideIndex: number;
  totalSlides: number;
  fetchImage?: ImageFetcher;
  onWarning?: (message: string) => void;
}

function renderCoverSlide(slide: PptxSlide, data: CoverSlide, ctx: SlideRenderContext): void {
  const { fonts, meta } = ctx;

  // Right-side geometric sci-fi HUD decoration
  slide.addShape("rect", {
    x: 9.7,
    y: 0.9,
    w: 2.9,
    h: 2.9,
    fill: { color: SCIFI_COLORS.surface, transparency: 72 },
    line: { color: SCIFI_COLORS.borderCyan, width: 1.2 },
  });
  slide.addShape("rect", {
    x: 10.1,
    y: 1.3,
    w: 2.1,
    h: 2.1,
    fill: { color: SCIFI_COLORS.purple, transparency: 88 },
    line: { color: SCIFI_COLORS.purple, width: 1, dashType: "dash" },
  });
  slide.addText("MD2PPT\n// 16:9", {
    x: 10.2,
    y: 1.95,
    w: 1.9,
    h: 0.85,
    fontFace: fonts.mono,
    fontSize: 12,
    bold: true,
    color: SCIFI_COLORS.cyan,
    align: "center",
    valign: "middle",
    margin: 0,
  });

  // Tagline pill
  const tagline = data.tagline ?? "SYS // OPEN SOURCE TECHNICAL BRIEFING";
  slide.addShape("roundRect", {
    x: 0.72,
    y: 0.95,
    w: 5.4,
    h: 0.38,
    rectRadius: 0.06,
    fill: { color: SCIFI_COLORS.surfaceElevated },
    line: { color: SCIFI_COLORS.borderCyan, width: 1 },
  });
  slide.addText(tagline.toUpperCase(), {
    x: 0.88,
    y: 0.95,
    w: 5.1,
    h: 0.38,
    fontFace: fonts.mono,
    fontSize: 10,
    bold: true,
    color: SCIFI_COLORS.cyan,
    valign: "middle",
    charSpacing: 1.2,
    margin: 0,
  });

  // Main Title
  slide.addText(data.title, {
    x: 0.72,
    y: 1.58,
    w: 8.75,
    h: 1.55,
    fontFace: fonts.heading,
    fontSize: 40,
    bold: true,
    color: SCIFI_COLORS.textPrimary,
    valign: "middle",
    margin: 0,
  });

  // Neon cyan rule
  slide.addShape("rect", {
    x: 0.72,
    y: 3.24,
    w: 2.1,
    h: 0.06,
    fill: { color: SCIFI_COLORS.cyan },
    line: { type: "none" },
  });

  // Subtitle
  slide.addText(data.subtitle, {
    x: 0.72,
    y: 3.48,
    w: 9.8,
    h: 0.85,
    fontFace: fonts.body,
    fontSize: 17.5,
    color: SCIFI_COLORS.textSecondary,
    valign: "top",
    margin: 0,
  });

  // Metric capsules row
  const metricCount = data.metrics.length;
  const gap = 0.24;
  const totalW = SCIFI_CANVAS.width - 1.44;
  const pillW = Math.min(2.85, (totalW - gap * (metricCount - 1)) / metricCount);
  const pillY = 4.72;
  const pillH = 1.05;

  data.metrics.forEach((metric, idx) => {
    const pillX = 0.72 + idx * (pillW + gap);
    const accent = idx % 2 === 0 ? SCIFI_COLORS.cyan : SCIFI_COLORS.purple;
    drawSciFiCard(slide, {
      x: pillX,
      y: pillY,
      w: pillW,
      h: pillH,
      accentColor: accent,
      fillColor: SCIFI_COLORS.surface,
      borderColor: SCIFI_COLORS.border,
      topAccent: true,
    });

    slide.addText(metric.label.toUpperCase(), {
      x: pillX + 0.18,
      y: pillY + 0.16,
      w: pillW - 0.36,
      h: 0.25,
      fontFace: fonts.mono,
      fontSize: 9.5,
      color: SCIFI_COLORS.textMuted,
      charSpacing: 1,
      margin: 0,
    });

    slide.addText(metric.value, {
      x: pillX + 0.18,
      y: pillY + 0.44,
      w: pillW - 0.36,
      h: 0.46,
      fontFace: fonts.heading,
      fontSize: 18,
      bold: true,
      color: idx % 2 === 0 ? SCIFI_COLORS.cyan : SCIFI_COLORS.textPrimary,
      valign: "middle",
      margin: 0,
    });
  });

  // Footer bar
  slide.addShape("rect", {
    x: 0.72,
    y: 6.26,
    w: SCIFI_CANVAS.width - 1.44,
    h: 0.015,
    fill: { color: SCIFI_COLORS.border },
    line: { type: "none" },
  });

  const authorText = [data.author ?? meta.author, data.date ?? meta.date]
    .filter(Boolean)
    .join("  //  ");

  if (authorText) {
    slide.addText(authorText, {
      x: 0.72,
      y: 6.44,
      w: 6.2,
      h: 0.35,
      fontFace: fonts.mono,
      fontSize: 11.5,
      color: SCIFI_COLORS.textSecondary,
      margin: 0,
    });
  }

  slide.addText(meta.repoFullName, {
    x: SCIFI_CANVAS.width - 5.5 - 0.72,
    y: 6.44,
    w: 5.5,
    h: 0.35,
    fontFace: fonts.mono,
    fontSize: 11.5,
    bold: true,
    color: SCIFI_COLORS.cyanSoft,
    align: "right",
    hyperlink: { url: meta.repoUrl },
    margin: 0,
  });
}

function renderSectionSlide(slide: PptxSlide, data: SectionSlide, ctx: SlideRenderContext): void {
  const { fonts } = ctx;

  // Big section card backdrop
  drawSciFiCard(slide, {
    x: 0.85,
    y: 1.55,
    w: 11.633,
    h: 4.35,
    accentColor: SCIFI_COLORS.cyan,
    fillColor: SCIFI_COLORS.surface,
    borderColor: SCIFI_COLORS.borderCyan,
    topAccent: true,
  });

  // Giant section number
  slide.addText(data.sectionNumber, {
    x: 1.15,
    y: 2.15,
    w: 2.95,
    h: 2.8,
    fontFace: fonts.mono,
    fontSize: 92,
    bold: true,
    color: SCIFI_COLORS.cyan,
    align: "center",
    valign: "middle",
    margin: 0,
  });

  // Vertical neon divider
  slide.addShape("rect", {
    x: 4.25,
    y: 2.15,
    w: 0.055,
    h: 3.05,
    fill: { color: SCIFI_COLORS.purple },
    line: { type: "none" },
  });

  // Tag
  slide.addText((data.sectionLabel ?? `SECTION // ${data.sectionNumber}`).toUpperCase(), {
    x: 4.65,
    y: 2.2,
    w: 7.4,
    h: 0.34,
    fontFace: fonts.mono,
    fontSize: 11,
    bold: true,
    color: SCIFI_COLORS.purpleSoft,
    charSpacing: 1.5,
    margin: 0,
  });

  // Section Title
  slide.addText(data.title, {
    x: 4.65,
    y: 2.65,
    w: 7.4,
    h: 1.25,
    fontFace: fonts.heading,
    fontSize: 34,
    bold: true,
    color: SCIFI_COLORS.textPrimary,
    valign: "middle",
    margin: 0,
  });

  // Transition Lead
  slide.addText(data.lead, {
    x: 4.65,
    y: 4.02,
    w: 7.35,
    h: 1.2,
    fontFace: fonts.body,
    fontSize: 16.5,
    color: SCIFI_COLORS.textSecondary,
    valign: "top",
    margin: 0,
  });
}

function renderHeroMetricSlide(
  slide: PptxSlide,
  data: HeroMetricSlide,
  ctx: SlideRenderContext,
): void {
  const { fonts } = ctx;
  const topY = SCIFI_CANVAS.contentTop;
  const availH = SCIFI_CANVAS.contentBottom - topY;

  // Left: key points (1..3)
  const leftX = SCIFI_CANVAS.marginX;
  const leftW = 6.45;
  const pointCount = data.points.length;
  const pointGap = 0.22;
  const pointH = (availH - pointGap * (pointCount - 1)) / pointCount;

  data.points.forEach((pt, idx) => {
    const py = topY + idx * (pointH + pointGap);
    drawSciFiCard(slide, {
      x: leftX,
      y: py,
      w: leftW,
      h: pointH,
      accentColor: SCIFI_COLORS.cyan,
      fillColor: SCIFI_COLORS.surface,
      borderColor: SCIFI_COLORS.border,
      topAccent: false,
      leftAccent: true,
    });

    slide.addText(String(idx + 1).padStart(2, "0"), {
      x: leftX + 0.22,
      y: py + 0.16,
      w: 0.55,
      h: 0.36,
      fontFace: fonts.mono,
      fontSize: 13,
      bold: true,
      color: SCIFI_COLORS.cyan,
      valign: "middle",
      margin: 0,
    });

    slide.addText(pt.heading, {
      x: leftX + 0.82,
      y: py + 0.16,
      w: leftW - 1.04,
      h: 0.36,
      fontFace: fonts.heading,
      fontSize: 16,
      bold: true,
      color: SCIFI_COLORS.textPrimary,
      valign: "middle",
      margin: 0,
    });

    slide.addText(pt.detail, {
      x: leftX + 0.82,
      y: py + 0.58,
      w: leftW - 1.04,
      h: pointH - 0.72,
      fontFace: fonts.body,
      fontSize: 13,
      color: SCIFI_COLORS.textBody,
      valign: "top",
      margin: 0,
    });
  });

  // Right: metric KPI cards (2..3)
  const rightX = leftX + leftW + 0.36;
  const rightW = SCIFI_CANVAS.width - SCIFI_CANVAS.marginX - rightX;
  const metricCount = data.metrics.length;
  const metricGap = 0.22;
  const metricH = (availH - metricGap * (metricCount - 1)) / metricCount;

  data.metrics.forEach((m, idx) => {
    const my = topY + idx * (metricH + metricGap);
    const accent = idx % 2 === 0 ? SCIFI_COLORS.cyan : SCIFI_COLORS.purple;
    drawSciFiCard(slide, {
      x: rightX,
      y: my,
      w: rightW,
      h: metricH,
      accentColor: accent,
      fillColor: SCIFI_COLORS.surfaceElevated,
      borderColor: idx % 2 === 0 ? SCIFI_COLORS.borderCyan : SCIFI_COLORS.purple,
      topAccent: true,
    });

    slide.addText(m.value, {
      x: rightX + 0.24,
      y: my + 0.18,
      w: rightW - 0.48,
      h: metricCount === 3 ? 0.58 : 0.78,
      fontFace: fonts.mono,
      fontSize: metricCount === 3 ? 30 : 38,
      bold: true,
      color: idx % 2 === 0 ? SCIFI_COLORS.cyan : SCIFI_COLORS.purpleSoft,
      valign: "middle",
      margin: 0,
    });

    slide.addText(m.label, {
      x: rightX + 0.24,
      y: my + (metricCount === 3 ? 0.76 : 1.0),
      w: rightW - 0.48,
      h: 0.3,
      fontFace: fonts.heading,
      fontSize: 14,
      bold: true,
      color: SCIFI_COLORS.textPrimary,
      valign: "middle",
      margin: 0,
    });

    if (m.context) {
      slide.addText(m.context, {
        x: rightX + 0.24,
        y: my + (metricCount === 3 ? 1.08 : 1.36),
        w: rightW - 0.48,
        h: metricH - (metricCount === 3 ? 1.18 : 1.48),
        fontFace: fonts.body,
        fontSize: 11.5,
        color: SCIFI_COLORS.textSecondary,
        valign: "top",
        margin: 0,
      });
    }
  });
}

function renderBentoCardsSlide(
  slide: PptxSlide,
  data: BentoCardsSlide,
  ctx: SlideRenderContext,
): void {
  const { fonts } = ctx;
  const topY = SCIFI_CANVAS.contentTop;
  const availH = SCIFI_CANVAS.contentBottom - topY;
  const count = data.cards.length;

  if (count === 3) {
    const gap = 0.3;
    const cardW = (SCIFI_CANVAS.contentWidth - gap * 2) / 3;
    const cardH = availH;

    data.cards.forEach((card, idx) => {
      const cx = SCIFI_CANVAS.marginX + idx * (cardW + gap);
      const accent = idx % 2 === 0 ? SCIFI_COLORS.cyan : SCIFI_COLORS.purple;
      drawBentoCard(slide, card, idx, { x: cx, y: topY, w: cardW, h: cardH }, accent, fonts);
    });
    return;
  }

  // 4 cards -> clean 2x2 bento grid
  const gapX = 0.32;
  const gapY = 0.28;
  const cardW = (SCIFI_CANVAS.contentWidth - gapX) / 2;
  const cardH = (availH - gapY) / 2;

  data.cards.forEach((card, idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const cx = SCIFI_CANVAS.marginX + col * (cardW + gapX);
    const cy = topY + row * (cardH + gapY);
    const accent = (col + row) % 2 === 0 ? SCIFI_COLORS.cyan : SCIFI_COLORS.purple;
    drawBentoCard(slide, card, idx, { x: cx, y: cy, w: cardW, h: cardH }, accent, fonts);
  });
}

function drawBentoCard(
  slide: PptxSlide,
  card: BentoCardsSlide["cards"][number],
  idx: number,
  box: { x: number; y: number; w: number; h: number },
  accent: string,
  fonts: SciFiFonts,
): void {
  drawSciFiCard(slide, {
    ...box,
    accentColor: accent,
    fillColor: SCIFI_COLORS.surface,
    borderColor: SCIFI_COLORS.border,
    topAccent: true,
  });

  const tagLabel = `${String(idx + 1).padStart(2, "0")}${card.tag ? ` // ${card.tag.toUpperCase()}` : ""}`;
  slide.addText(tagLabel, {
    x: box.x + 0.24,
    y: box.y + 0.2,
    w: box.w - 0.48,
    h: 0.28,
    fontFace: fonts.mono,
    fontSize: 10,
    bold: true,
    color: accent === SCIFI_COLORS.cyan ? SCIFI_COLORS.cyan : SCIFI_COLORS.purpleSoft,
    charSpacing: 1.1,
    margin: 0,
  });

  slide.addText(card.title, {
    x: box.x + 0.24,
    y: box.y + 0.56,
    w: box.w - 0.48,
    h: 0.44,
    fontFace: fonts.heading,
    fontSize: 18,
    bold: true,
    color: SCIFI_COLORS.textPrimary,
    valign: "middle",
    margin: 0,
  });

  slide.addText(card.body, {
    x: box.x + 0.24,
    y: box.y + 1.08,
    w: box.w - 0.48,
    h: box.h - 1.24,
    fontFace: fonts.body,
    fontSize: 13.5,
    color: SCIFI_COLORS.textBody,
    valign: "top",
    margin: 0,
  });
}

async function renderCodeDemoSlide(
  slide: PptxSlide,
  data: CodeDemoSlide,
  ctx: SlideRenderContext,
): Promise<void> {
  const { fonts, onWarning } = ctx;
  const topY = SCIFI_CANVAS.contentTop;
  const availH = SCIFI_CANVAS.contentBottom - topY;

  // Left: 1..3 highlight cards
  const leftX = SCIFI_CANVAS.marginX;
  const leftW = 4.25;
  const count = data.highlights.length;
  const gap = 0.2;
  const cardH = (availH - gap * (count - 1)) / count;

  data.highlights.forEach((item, idx) => {
    const cy = topY + idx * (cardH + gap);
    drawSciFiCard(slide, {
      x: leftX,
      y: cy,
      w: leftW,
      h: cardH,
      accentColor: idx % 2 === 0 ? SCIFI_COLORS.cyan : SCIFI_COLORS.purple,
      fillColor: SCIFI_COLORS.surface,
      borderColor: SCIFI_COLORS.border,
      topAccent: false,
      leftAccent: true,
    });

    slide.addText(`${String(idx + 1).padStart(2, "0")}  ${item.heading}`, {
      x: leftX + 0.2,
      y: cy + 0.14,
      w: leftW - 0.36,
      h: 0.34,
      fontFace: fonts.heading,
      fontSize: 14,
      bold: true,
      color: SCIFI_COLORS.textPrimary,
      valign: "middle",
      margin: 0,
    });

    slide.addText(item.detail, {
      x: leftX + 0.2,
      y: cy + 0.52,
      w: leftW - 0.36,
      h: cardH - 0.64,
      fontFace: fonts.body,
      fontSize: 12,
      color: SCIFI_COLORS.textSecondary,
      valign: "top",
      margin: 0,
    });
  });

  // Right: terminal code window
  const termX = leftX + leftW + 0.32;
  const termW = SCIFI_CANVAS.width - SCIFI_CANVAS.marginX - termX;
  const termH = availH;

  slide.addShape("roundRect", {
    x: termX,
    y: topY,
    w: termW,
    h: termH,
    rectRadius: 0.08,
    fill: { color: SCIFI_COLORS.terminalBg },
    line: { color: SCIFI_COLORS.borderCyan, width: 1.2 },
  });

  // Window header bar
  const barH = 0.44;
  slide.addShape("rect", {
    x: termX + 0.02,
    y: topY + 0.02,
    w: termW - 0.04,
    h: barH,
    fill: { color: SCIFI_COLORS.surfaceElevated },
    line: { color: SCIFI_COLORS.border, width: 0.5 },
  });

  // Traffic light dots
  const dotColors = [SCIFI_COLORS.danger, SCIFI_COLORS.warning, SCIFI_COLORS.success];
  dotColors.forEach((dotColor, i) => {
    slide.addShape("ellipse", {
      x: termX + 0.2 + i * 0.22,
      y: topY + 0.16,
      w: 0.12,
      h: 0.12,
      fill: { color: dotColor },
      line: { type: "none" },
    });
  });

  slide.addText(data.code.filename ?? `snippet.${data.code.language}`, {
    x: termX + 0.96,
    y: topY + 0.06,
    w: termW - 2.3,
    h: 0.34,
    fontFace: fonts.mono,
    fontSize: 10,
    color: SCIFI_COLORS.textSecondary,
    valign: "middle",
    margin: 0,
  });

  // Language badge
  slide.addShape("roundRect", {
    x: termX + termW - 1.24,
    y: topY + 0.1,
    w: 1.06,
    h: 0.26,
    rectRadius: 0.04,
    fill: { color: SCIFI_COLORS.bg },
    line: { color: SCIFI_COLORS.cyan, width: 0.75 },
  });
  slide.addText(data.code.language.toUpperCase(), {
    x: termX + termW - 1.24,
    y: topY + 0.1,
    w: 1.06,
    h: 0.26,
    fontFace: fonts.mono,
    fontSize: 9,
    bold: true,
    color: SCIFI_COLORS.cyan,
    align: "center",
    valign: "middle",
    margin: 0,
  });

  const lineCount = data.code.snippet.replace(/\r\n/g, "\n").trimEnd().split("\n").length;
  const codeFontSize = lineCount >= 12 ? 10.5 : 11.5;

  const highlighted = await highlightCodeToTextRuns(data.code.snippet, data.code.language, {
    fontFace: fonts.mono,
    fontSize: codeFontSize,
    onWarning,
  });

  slide.addText(highlighted.runs, {
    x: termX + 0.22,
    y: topY + barH + 0.16,
    w: termW - 0.44,
    h: termH - barH - 0.3,
    valign: "top",
    paraSpaceAfter: 2,
    margin: 0,
  });
}

async function renderDiagramFocusSlide(
  slide: PptxSlide,
  data: DiagramFocusSlide,
  ctx: SlideRenderContext,
): Promise<void> {
  const { fonts, fetchImage = fetchSafeImage, onWarning } = ctx;
  const topY = SCIFI_CANVAS.contentTop;
  const viewportH = 3.38;
  const viewportBox = {
    x: SCIFI_CANVAS.marginX,
    y: topY,
    w: SCIFI_CANVAS.contentWidth,
    h: viewportH,
  };

  // Framed viewport backdrop
  slide.addShape("roundRect", {
    x: viewportBox.x,
    y: viewportBox.y,
    w: viewportBox.w,
    h: viewportBox.h,
    rectRadius: 0.08,
    fill: { color: SCIFI_COLORS.terminalBg },
    line: { color: SCIFI_COLORS.borderCyan, width: 1.2 },
  });
  drawCornerBrackets(
    slide,
    viewportBox.x + 0.1,
    viewportBox.y + 0.1,
    viewportBox.w - 0.2,
    viewportBox.h - 0.2,
    0.16,
    SCIFI_COLORS.purple,
  );

  let renderedImage = false;
  if (data.diagram.imageUrl) {
    const fetched = await fetchImage(data.diagram.imageUrl, onWarning);
    if (fetched) {
      const imgPadX = 0.32;
      const imgPadY = 0.24;
      const imgW = viewportBox.w - imgPadX * 2;
      const imgH = viewportBox.h - imgPadY * 2;
      slide.addImage({
        data: fetched.dataUri,
        x: viewportBox.x + imgPadX,
        y: viewportBox.y + imgPadY,
        w: imgW,
        h: imgH,
        altText: data.diagram.imageAlt ?? data.title,
        sizing: {
          type: "contain",
          w: imgW,
          h: imgH,
        },
      });
      renderedImage = true;
    }
  }

  if (!renderedImage) {
    const flowNodes = resolveFallbackFlowNodes(data);
    drawVectorFlowDiagram(slide, flowNodes, viewportBox, fonts);
  }

  // Bottom takeaways strip (2..3 horizontal cards)
  const stripY = topY + viewportH + 0.22;
  const stripH = SCIFI_CANVAS.contentBottom - stripY;
  const count = data.takeaways.length;
  const gap = 0.24;
  const cardW = (SCIFI_CANVAS.contentWidth - gap * (count - 1)) / count;

  data.takeaways.forEach((item, idx) => {
    const cx = SCIFI_CANVAS.marginX + idx * (cardW + gap);
    drawSciFiCard(slide, {
      x: cx,
      y: stripY,
      w: cardW,
      h: stripH,
      accentColor: idx % 2 === 0 ? SCIFI_COLORS.cyan : SCIFI_COLORS.purple,
      fillColor: SCIFI_COLORS.surface,
      borderColor: SCIFI_COLORS.border,
      topAccent: false,
      leftAccent: true,
    });

    slide.addText(item, {
      x: cx + 0.2,
      y: stripY + 0.1,
      w: cardW - 0.34,
      h: stripH - 0.2,
      fontFace: fonts.body,
      fontSize: 12,
      color: SCIFI_COLORS.textBody,
      valign: "middle",
      margin: 0,
    });
  });
}

function getToneColor(tone: "negative" | "neutral" | "positive"): {
  accent: string;
  marker: string;
} {
  if (tone === "positive") {
    return { accent: SCIFI_COLORS.success, marker: "✓" };
  }
  if (tone === "negative") {
    return { accent: SCIFI_COLORS.danger, marker: "✕" };
  }
  return { accent: SCIFI_COLORS.cyan, marker: "◆" };
}

function renderCompareSplitSlide(
  slide: PptxSlide,
  data: CompareSplitSlide,
  ctx: SlideRenderContext,
): void {
  const { fonts } = ctx;
  const topY = SCIFI_CANVAS.contentTop;
  const availH = SCIFI_CANVAS.contentBottom - topY;
  const gap = 0.49;
  const colW = (SCIFI_CANVAS.contentWidth - gap) / 2;

  const columns = [
    { x: SCIFI_CANVAS.marginX, col: data.left },
    { x: SCIFI_CANVAS.marginX + colW + gap, col: data.right },
  ];

  for (const { x, col } of columns) {
    const { accent, marker } = getToneColor(col.tone);

    drawSciFiCard(slide, {
      x,
      y: topY,
      w: colW,
      h: availH,
      accentColor: accent,
      fillColor: SCIFI_COLORS.surface,
      borderColor: SCIFI_COLORS.border,
      topAccent: true,
    });

    // Header band
    slide.addShape("rect", {
      x: x + 0.02,
      y: topY + 0.08,
      w: colW - 0.04,
      h: 0.68,
      fill: { color: SCIFI_COLORS.surfaceElevated },
      line: { type: "none" },
    });

    slide.addText(col.heading, {
      x: x + 0.26,
      y: topY + 0.14,
      w: colW - 0.52,
      h: 0.54,
      fontFace: fonts.heading,
      fontSize: 18,
      bold: true,
      color: accent,
      valign: "middle",
      margin: 0,
    });

    // Items (1..4)
    const itemTop = topY + 0.94;
    const itemAreaH = availH - 1.12;
    const itemGap = 0.16;
    const itemCount = col.items.length;
    const itemH = (itemAreaH - itemGap * (itemCount - 1)) / itemCount;

    col.items.forEach((text, idx) => {
      const iy = itemTop + idx * (itemH + itemGap);
      slide.addShape("roundRect", {
        x: x + 0.22,
        y: iy,
        w: colW - 0.44,
        h: itemH,
        rectRadius: 0.05,
        fill: { color: SCIFI_COLORS.terminalBg },
        line: { color: SCIFI_COLORS.border, width: 0.75 },
      });

      slide.addText(marker, {
        x: x + 0.36,
        y: iy,
        w: 0.34,
        h: itemH,
        fontFace: fonts.mono,
        fontSize: 13.5,
        bold: true,
        color: accent,
        valign: "middle",
        margin: 0,
      });

      slide.addText(text, {
        x: x + 0.74,
        y: iy + 0.06,
        w: colW - 1.08,
        h: itemH - 0.12,
        fontFace: fonts.body,
        fontSize: 13.5,
        color: SCIFI_COLORS.textBody,
        valign: "middle",
        margin: 0,
      });
    });
  }

  // Central VS badge
  const vsSize = 0.54;
  const vsX = SCIFI_CANVAS.marginX + colW + (gap - vsSize) / 2;
  const vsY = topY + availH / 2 - vsSize / 2;
  slide.addShape("ellipse", {
    x: vsX,
    y: vsY,
    w: vsSize,
    h: vsSize,
    fill: { color: SCIFI_COLORS.bg },
    line: { color: SCIFI_COLORS.cyan, width: 1.5 },
  });
  slide.addText("VS", {
    x: vsX,
    y: vsY,
    w: vsSize,
    h: vsSize,
    fontFace: fonts.mono,
    fontSize: 11,
    bold: true,
    color: SCIFI_COLORS.cyan,
    align: "center",
    valign: "middle",
    margin: 0,
  });
}

function renderTakeawayCtaSlide(
  slide: PptxSlide,
  data: TakeawayCtaSlide,
  ctx: SlideRenderContext,
): void {
  const { fonts } = ctx;
  const topY = SCIFI_CANVAS.contentTop;
  const mainH = 3.78;

  // Left: conclusions (1..3)
  const leftX = SCIFI_CANVAS.marginX;
  const leftW = 6.45;
  const count = data.conclusions.length;
  const gap = 0.2;
  const itemH = (mainH - gap * (count - 1)) / count;

  data.conclusions.forEach((conclusion, idx) => {
    const iy = topY + idx * (itemH + gap);
    drawSciFiCard(slide, {
      x: leftX,
      y: iy,
      w: leftW,
      h: itemH,
      accentColor: SCIFI_COLORS.cyan,
      fillColor: SCIFI_COLORS.surface,
      borderColor: SCIFI_COLORS.border,
      topAccent: false,
      leftAccent: true,
    });

    slide.addText(String(idx + 1).padStart(2, "0"), {
      x: leftX + 0.22,
      y: iy,
      w: 0.55,
      h: itemH,
      fontFace: fonts.mono,
      fontSize: 16,
      bold: true,
      color: SCIFI_COLORS.cyan,
      valign: "middle",
      margin: 0,
    });

    slide.addText(conclusion, {
      x: leftX + 0.84,
      y: iy + 0.08,
      w: leftW - 1.06,
      h: itemH - 0.16,
      fontFace: fonts.body,
      fontSize: 14,
      color: SCIFI_COLORS.textPrimary,
      valign: "middle",
      margin: 0,
    });
  });

  // Right: GitHub repo card
  const rightX = leftX + leftW + 0.36;
  const rightW = SCIFI_CANVAS.width - SCIFI_CANVAS.marginX - rightX;

  drawSciFiCard(slide, {
    x: rightX,
    y: topY,
    w: rightW,
    h: mainH,
    accentColor: SCIFI_COLORS.cyan,
    fillColor: SCIFI_COLORS.surfaceElevated,
    borderColor: SCIFI_COLORS.cyan,
    topAccent: true,
  });

  slide.addText("GITHUB REPOSITORY // TRY IT NOW", {
    x: rightX + 0.26,
    y: topY + 0.22,
    w: rightW - 0.52,
    h: 0.28,
    fontFace: fonts.mono,
    fontSize: 9.5,
    bold: true,
    color: SCIFI_COLORS.purpleSoft,
    charSpacing: 1.2,
    margin: 0,
  });

  slide.addText(data.repoCard.fullName, {
    x: rightX + 0.26,
    y: topY + 0.58,
    w: rightW - 0.52,
    h: 0.56,
    fontFace: fonts.mono,
    fontSize: 21,
    bold: true,
    color: SCIFI_COLORS.cyan,
    valign: "middle",
    margin: 0,
  });

  slide.addText(data.repoCard.summary, {
    x: rightX + 0.26,
    y: topY + 1.22,
    w: rightW - 0.52,
    h: 0.95,
    fontFace: fonts.body,
    fontSize: 13,
    color: SCIFI_COLORS.textBody,
    valign: "top",
    margin: 0,
  });

  slide.addText(data.repoCard.url, {
    x: rightX + 0.26,
    y: topY + 2.24,
    w: rightW - 0.52,
    h: 0.42,
    fontFace: fonts.mono,
    fontSize: 11,
    color: SCIFI_COLORS.cyanSoft,
    hyperlink: { url: data.repoCard.url },
    valign: "middle",
    margin: 0,
  });

  if (data.repoCard.command) {
    slide.addShape("roundRect", {
      x: rightX + 0.24,
      y: topY + 2.86,
      w: rightW - 0.48,
      h: 0.66,
      rectRadius: 0.05,
      fill: { color: SCIFI_COLORS.terminalBg },
      line: { color: SCIFI_COLORS.borderCyan, width: 1 },
    });
    slide.addText(`$ ${data.repoCard.command}`, {
      x: rightX + 0.38,
      y: topY + 2.9,
      w: rightW - 0.76,
      h: 0.58,
      fontFace: fonts.mono,
      fontSize: 10,
      color: SCIFI_COLORS.success,
      valign: "middle",
      margin: 0,
    });
  }

  // Bottom: use-case tags strip
  const tagsY = topY + mainH + 0.28;
  const tagsH = SCIFI_CANVAS.contentBottom - tagsY;

  slide.addText("USE CASES //", {
    x: SCIFI_CANVAS.marginX,
    y: tagsY,
    w: 1.5,
    h: tagsH,
    fontFace: fonts.mono,
    fontSize: 10.5,
    bold: true,
    color: SCIFI_COLORS.textMuted,
    valign: "middle",
    margin: 0,
  });

  const tagsStartX = SCIFI_CANVAS.marginX + 1.58;
  const tagsAvailW = SCIFI_CANVAS.contentWidth - 1.58;
  const tagGap = 0.2;
  const tagCount = data.useCaseTags.length;
  const tagW = (tagsAvailW - tagGap * (tagCount - 1)) / tagCount;

  data.useCaseTags.forEach((tag, idx) => {
    const tx = tagsStartX + idx * (tagW + tagGap);
    const borderColor = idx % 2 === 0 ? SCIFI_COLORS.cyan : SCIFI_COLORS.purple;
    slide.addShape("roundRect", {
      x: tx,
      y: tagsY + 0.08,
      w: tagW,
      h: tagsH - 0.16,
      rectRadius: 0.08,
      fill: { color: SCIFI_COLORS.surfaceElevated },
      line: { color: borderColor, width: 1 },
    });
    slide.addText(tag, {
      x: tx + 0.08,
      y: tagsY + 0.08,
      w: tagW - 0.16,
      h: tagsH - 0.16,
      fontFace: fonts.body,
      fontSize: 12,
      bold: true,
      color: SCIFI_COLORS.textPrimary,
      align: "center",
      valign: "middle",
      margin: 0,
    });
  });
}

export async function renderSciFiSlide(
  pptx: PptxPresentation,
  slideData: DeckSlide,
  ctx: SlideRenderContext,
): Promise<PptxSlide> {
  const slide = pptx.addSlide();
  applySciFiBackground(slide);

  const isCover = slideData.layout === "cover";
  const isSection = slideData.layout === "section";

  if (!isCover && !isSection) {
    drawSlideHeader(slide, {
      sectionLabel: slideData.sectionLabel,
      title: slideData.title,
      subtitle: "subtitle" in slideData ? slideData.subtitle : undefined,
      fonts: ctx.fonts,
    });
  }

  switch (slideData.layout) {
    case "cover":
      renderCoverSlide(slide, slideData, ctx);
      break;
    case "section":
      renderSectionSlide(slide, slideData, ctx);
      break;
    case "hero-metric":
      renderHeroMetricSlide(slide, slideData, ctx);
      break;
    case "bento-cards":
      renderBentoCardsSlide(slide, slideData, ctx);
      break;
    case "code-demo":
      await renderCodeDemoSlide(slide, slideData, ctx);
      break;
    case "diagram-focus":
      await renderDiagramFocusSlide(slide, slideData, ctx);
      break;
    case "compare-split":
      renderCompareSplitSlide(slide, slideData, ctx);
      break;
    case "takeaway-cta":
      renderTakeawayCtaSlide(slide, slideData, ctx);
      break;
  }

  if (!isCover) {
    drawSlideFooter(slide, {
      slideIndex: ctx.slideIndex,
      totalSlides: ctx.totalSlides,
      repoFullName: ctx.meta.repoFullName,
      fonts: ctx.fonts,
    });
  }

  slide.addNotes(slideData.speakerNotes);
  return slide;
}
