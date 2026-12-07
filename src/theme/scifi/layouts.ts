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
  fitFontSize,
  formatHudLabel,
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

const BODY_LINE_SPACING = 1.24;

function renderCoverSlide(slide: PptxSlide, data: CoverSlide, ctx: SlideRenderContext): void {
  const { fonts, meta } = ctx;
  const x = SCIFI_CANVAS.marginX;
  const contentW = SCIFI_CANVAS.contentWidth;

  // Clean left-accented tagline strip (no oversized empty capsule, no watermark box)
  const tagline = formatHudLabel(data.tagline ?? "SYS // OPEN SOURCE TECHNICAL BRIEFING");
  slide.addShape("rect", {
    x,
    y: 1.05,
    w: 0.06,
    h: 0.3,
    fill: { color: SCIFI_COLORS.cyan },
    line: { type: "none" },
  });
  slide.addText(tagline, {
    x: x + 0.18,
    y: 1.02,
    w: contentW - 0.18,
    h: 0.36,
    fontFace: fonts.mono,
    fontSize: 11,
    bold: true,
    color: SCIFI_COLORS.cyan,
    valign: "middle",
    charSpacing: 0.8,
    margin: 0,
  });

  // Main Title spanning full safe content grid with adaptive single-line sizing
  const coverTitleSize = fitFontSize(data.title, contentW, 38, 28, 1);
  slide.addText(data.title, {
    x,
    y: 1.66,
    w: contentW,
    h: 1.25,
    fontFace: fonts.heading,
    fontSize: coverTitleSize,
    bold: true,
    color: SCIFI_COLORS.textPrimary,
    valign: "middle",
    margin: 0,
  });

  // Neon cyan rule + subtle hairline track across full grid
  slide.addShape("rect", {
    x,
    y: 3.12,
    w: 2.0,
    h: 0.055,
    fill: { color: SCIFI_COLORS.cyan },
    line: { type: "none" },
  });
  slide.addShape("rect", {
    x: x + 2.08,
    y: 3.14,
    w: contentW - 2.08,
    h: 0.015,
    fill: { color: SCIFI_COLORS.border },
    line: { type: "none" },
  });

  // Subtitle
  const subSize = fitFontSize(data.subtitle, contentW, 17.5, 14, 2);
  slide.addText(data.subtitle, {
    x,
    y: 3.4,
    w: contentW,
    h: 0.88,
    fontFace: fonts.body,
    fontSize: subSize,
    color: SCIFI_COLORS.textSecondary,
    lineSpacingMultiple: BODY_LINE_SPACING,
    valign: "top",
    margin: 0,
  });

  // Metric capsules row strictly aligned to left/right canvas margins
  const metricCount = data.metrics.length;
  const gap = 0.24;
  const pillW = (contentW - gap * (metricCount - 1)) / metricCount;
  const pillY = 4.68;
  const pillH = 1.12;

  data.metrics.forEach((metric, idx) => {
    const pillX = x + idx * (pillW + gap);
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

    slide.addText(formatHudLabel(metric.label), {
      x: pillX + 0.2,
      y: pillY + 0.18,
      w: pillW - 0.4,
      h: 0.26,
      fontFace: fonts.mono,
      fontSize: 9.5,
      color: SCIFI_COLORS.textMuted,
      charSpacing: 0.8,
      margin: 0,
    });

    const valSize = fitFontSize(metric.value, pillW - 0.4, 19, 13.5, 1);
    slide.addText(metric.value, {
      x: pillX + 0.2,
      y: pillY + 0.48,
      w: pillW - 0.4,
      h: 0.48,
      fontFace: fonts.heading,
      fontSize: valSize,
      bold: true,
      color: idx % 2 === 0 ? SCIFI_COLORS.cyan : SCIFI_COLORS.textPrimary,
      valign: "middle",
      margin: 0,
    });
  });

  // Footer rule & metadata strictly aligned to content grid
  slide.addShape("rect", {
    x,
    y: 6.26,
    w: contentW,
    h: 0.015,
    fill: { color: SCIFI_COLORS.border },
    line: { type: "none" },
  });

  const authorText = [data.author ?? meta.author, data.date ?? meta.date]
    .filter(Boolean)
    .join("  //  ");

  if (authorText) {
    slide.addText(authorText, {
      x,
      y: 6.44,
      w: 6.5,
      h: 0.35,
      fontFace: fonts.mono,
      fontSize: 11.5,
      color: SCIFI_COLORS.textSecondary,
      margin: 0,
    });
  }

  slide.addText(meta.repoFullName, {
    x: x + contentW - 5.5,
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
  const x = SCIFI_CANVAS.marginX;
  const contentW = SCIFI_CANVAS.contentWidth;

  drawSciFiCard(slide, {
    x,
    y: 1.55,
    w: contentW,
    h: 4.35,
    accentColor: SCIFI_COLORS.cyan,
    fillColor: SCIFI_COLORS.surface,
    borderColor: SCIFI_COLORS.borderCyan,
    topAccent: true,
  });

  // Giant section number
  slide.addText(data.sectionNumber, {
    x: x + 0.3,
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
    x: x + 3.45,
    y: 2.15,
    w: 0.055,
    h: 3.05,
    fill: { color: SCIFI_COLORS.purple },
    line: { type: "none" },
  });

  const textX = x + 3.85;
  const textW = contentW - 4.25;

  slide.addText(formatHudLabel(data.sectionLabel ?? `SECTION // ${data.sectionNumber}`), {
    x: textX,
    y: 2.18,
    w: textW,
    h: 0.34,
    fontFace: fonts.mono,
    fontSize: 11,
    bold: true,
    color: SCIFI_COLORS.purpleSoft,
    charSpacing: 1.2,
    margin: 0,
  });

  const secTitleSize = fitFontSize(data.title, textW, 33, 24, 1);
  slide.addText(data.title, {
    x: textX,
    y: 2.62,
    w: textW,
    h: 1.15,
    fontFace: fonts.heading,
    fontSize: secTitleSize,
    bold: true,
    color: SCIFI_COLORS.textPrimary,
    valign: "middle",
    margin: 0,
  });

  const leadSize = fitFontSize(data.lead, textW, 16, 13.5, 2);
  slide.addText(data.lead, {
    x: textX,
    y: 3.92,
    w: textW,
    h: 1.3,
    fontFace: fonts.body,
    fontSize: leadSize,
    color: SCIFI_COLORS.textSecondary,
    lineSpacingMultiple: BODY_LINE_SPACING,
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
      w: 0.52,
      h: 0.36,
      fontFace: fonts.mono,
      fontSize: 13,
      bold: true,
      color: SCIFI_COLORS.cyan,
      valign: "middle",
      margin: 0,
    });

    const headingSize = fitFontSize(pt.heading, leftW - 1.04, 15.5, 13, 1);
    slide.addText(pt.heading, {
      x: leftX + 0.8,
      y: py + 0.16,
      w: leftW - 1.04,
      h: 0.36,
      fontFace: fonts.heading,
      fontSize: headingSize,
      bold: true,
      color: SCIFI_COLORS.textPrimary,
      valign: "middle",
      margin: 0,
    });

    const detailSize = fitFontSize(pt.detail, leftW - 1.04, 13, 11, 2);
    slide.addText(pt.detail, {
      x: leftX + 0.8,
      y: py + 0.58,
      w: leftW - 1.04,
      h: pointH - 0.72,
      fontFace: fonts.body,
      fontSize: detailSize,
      color: SCIFI_COLORS.textBody,
      lineSpacingMultiple: BODY_LINE_SPACING,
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

    const valSize = fitFontSize(m.value, rightW - 0.48, metricCount === 3 ? 29 : 36, 20, 1);
    slide.addText(m.value, {
      x: rightX + 0.24,
      y: my + 0.16,
      w: rightW - 0.48,
      h: metricCount === 3 ? 0.56 : 0.78,
      fontFace: fonts.mono,
      fontSize: valSize,
      bold: true,
      color: idx % 2 === 0 ? SCIFI_COLORS.cyan : SCIFI_COLORS.purpleSoft,
      valign: "middle",
      margin: 0,
    });

    const labelSize = fitFontSize(m.label, rightW - 0.48, 14, 12, 1);
    slide.addText(m.label, {
      x: rightX + 0.24,
      y: my + (metricCount === 3 ? 0.74 : 0.98),
      w: rightW - 0.48,
      h: 0.3,
      fontFace: fonts.heading,
      fontSize: labelSize,
      bold: true,
      color: SCIFI_COLORS.textPrimary,
      valign: "middle",
      margin: 0,
    });

    if (m.context) {
      const ctxSize = fitFontSize(m.context, rightW - 0.48, 11.5, 10, 1);
      slide.addText(m.context, {
        x: rightX + 0.24,
        y: my + (metricCount === 3 ? 1.06 : 1.34),
        w: rightW - 0.48,
        h: metricH - (metricCount === 3 ? 1.16 : 1.46),
        fontFace: fonts.body,
        fontSize: ctxSize,
        color: SCIFI_COLORS.textSecondary,
        lineSpacingMultiple: 1.18,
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
      drawBentoCard(slide, card, idx, { x: cx, y: topY, w: cardW, h: cardH }, accent, fonts, 4);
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
    drawBentoCard(slide, card, idx, { x: cx, y: cy, w: cardW, h: cardH }, accent, fonts, 3);
  });
}

function drawBentoCard(
  slide: PptxSlide,
  card: BentoCardsSlide["cards"][number],
  idx: number,
  box: { x: number; y: number; w: number; h: number },
  accent: string,
  fonts: SciFiFonts,
  maxBodyLines: number,
): void {
  drawSciFiCard(slide, {
    ...box,
    accentColor: accent,
    fillColor: SCIFI_COLORS.surface,
    borderColor: SCIFI_COLORS.border,
    topAccent: true,
  });

  const tagLabel = `${String(idx + 1).padStart(2, "0")}${card.tag ? ` // ${formatHudLabel(card.tag)}` : ""}`;
  slide.addText(tagLabel, {
    x: box.x + 0.24,
    y: box.y + 0.2,
    w: box.w - 0.48,
    h: 0.28,
    fontFace: fonts.mono,
    fontSize: 10,
    bold: true,
    color: accent === SCIFI_COLORS.cyan ? SCIFI_COLORS.cyan : SCIFI_COLORS.purpleSoft,
    charSpacing: 1,
    margin: 0,
  });

  const cardTitleSize = fitFontSize(card.title, box.w - 0.48, 17.5, 14, 1);
  slide.addText(card.title, {
    x: box.x + 0.24,
    y: box.y + 0.56,
    w: box.w - 0.48,
    h: 0.42,
    fontFace: fonts.heading,
    fontSize: cardTitleSize,
    bold: true,
    color: SCIFI_COLORS.textPrimary,
    valign: "middle",
    margin: 0,
  });

  const bodySize = fitFontSize(card.body, box.w - 0.48, 13.5, 11.5, maxBodyLines);
  slide.addText(card.body, {
    x: box.x + 0.24,
    y: box.y + 1.06,
    w: box.w - 0.48,
    h: box.h - 1.24,
    fontFace: fonts.body,
    fontSize: bodySize,
    color: SCIFI_COLORS.textBody,
    lineSpacingMultiple: BODY_LINE_SPACING,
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

    const headingText = `${String(idx + 1).padStart(2, "0")}  ${item.heading}`;
    const headingSize = fitFontSize(headingText, leftW - 0.36, 14, 12, 1);
    slide.addText(headingText, {
      x: leftX + 0.2,
      y: cy + 0.14,
      w: leftW - 0.36,
      h: 0.34,
      fontFace: fonts.heading,
      fontSize: headingSize,
      bold: true,
      color: SCIFI_COLORS.textPrimary,
      valign: "middle",
      margin: 0,
    });

    const detailSize = fitFontSize(item.detail, leftW - 0.36, 12, 10.5, 3);
    slide.addText(item.detail, {
      x: leftX + 0.2,
      y: cy + 0.52,
      w: leftW - 0.36,
      h: cardH - 0.64,
      fontFace: fonts.body,
      fontSize: detailSize,
      color: SCIFI_COLORS.textSecondary,
      lineSpacingMultiple: BODY_LINE_SPACING,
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

  const codeLines = data.code.snippet.replace(/\r\n/g, "\n").trimEnd().split("\n");
  const maxLineChars = Math.max(...codeLines.map((l) => l.length), 1);
  let codeFontSize = codeLines.length >= 12 ? 10.5 : 11.5;
  if (maxLineChars > 66) {
    codeFontSize = Math.min(codeFontSize, 10);
  }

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
    0.14,
    SCIFI_COLORS.purple,
    45,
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

    const takeawaySize = fitFontSize(item, cardW - 0.34, 12, 10.5, 2);
    slide.addText(item, {
      x: cx + 0.2,
      y: stripY + 0.1,
      w: cardW - 0.34,
      h: stripH - 0.2,
      fontFace: fonts.body,
      fontSize: takeawaySize,
      color: SCIFI_COLORS.textBody,
      lineSpacingMultiple: 1.2,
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

    slide.addShape("rect", {
      x: x + 0.02,
      y: topY + 0.08,
      w: colW - 0.04,
      h: 0.68,
      fill: { color: SCIFI_COLORS.surfaceElevated },
      line: { type: "none" },
    });

    const headingSize = fitFontSize(col.heading, colW - 0.52, 17.5, 14, 1);
    slide.addText(col.heading, {
      x: x + 0.26,
      y: topY + 0.14,
      w: colW - 0.52,
      h: 0.54,
      fontFace: fonts.heading,
      fontSize: headingSize,
      bold: true,
      color: accent,
      valign: "middle",
      margin: 0,
    });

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

      const itemSize = fitFontSize(text, colW - 1.08, 13.5, 11.5, 2);
      slide.addText(text, {
        x: x + 0.74,
        y: iy + 0.06,
        w: colW - 1.08,
        h: itemH - 0.12,
        fontFace: fonts.body,
        fontSize: itemSize,
        color: SCIFI_COLORS.textBody,
        lineSpacingMultiple: 1.2,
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

    const itemSize = fitFontSize(conclusion, leftW - 1.06, 14, 12, 2);
    slide.addText(conclusion, {
      x: leftX + 0.84,
      y: iy + 0.08,
      w: leftW - 1.06,
      h: itemH - 0.16,
      fontFace: fonts.body,
      fontSize: itemSize,
      color: SCIFI_COLORS.textPrimary,
      lineSpacingMultiple: BODY_LINE_SPACING,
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

  const repoTitleSize = fitFontSize(data.repoCard.fullName, rightW - 0.52, 20, 14, 1);
  slide.addText(data.repoCard.fullName, {
    x: rightX + 0.26,
    y: topY + 0.58,
    w: rightW - 0.52,
    h: 0.56,
    fontFace: fonts.mono,
    fontSize: repoTitleSize,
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
    lineSpacingMultiple: BODY_LINE_SPACING,
    valign: "top",
    margin: 0,
  });

  slide.addText(data.repoCard.url, {
    x: rightX + 0.26,
    y: topY + 2.24,
    w: rightW - 0.52,
    h: 0.42,
    fontFace: fonts.mono,
    fontSize: 10.5,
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
    const cmdText = `$ ${data.repoCard.command}`;
    const cmdSize = fitFontSize(cmdText, rightW - 0.76, 10, 8.5, 1);
    slide.addText(cmdText, {
      x: rightX + 0.38,
      y: topY + 2.9,
      w: rightW - 0.76,
      h: 0.58,
      fontFace: fonts.mono,
      fontSize: cmdSize,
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
    const tagSize = fitFontSize(tag, tagW - 0.16, 12, 10, 1);
    slide.addText(tag, {
      x: tx + 0.08,
      y: tagsY + 0.08,
      w: tagW - 0.16,
      h: tagsH - 0.16,
      fontFace: fonts.body,
      fontSize: tagSize,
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
