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
  drawBottomCallout,
  drawGhostFrame,
  drawHairline,
  drawSlideFooter,
  drawSlideHeader,
  fitFontSize,
  formatHudLabel,
  parseRichTextRuns,
} from "./hud.js";
import { SCIFI_CANVAS, SCIFI_COLORS, SCIFI_MASTER_NAME, type SciFiFonts } from "./tokens.js";

export interface SlideRenderContext {
  meta: DeckMeta;
  fonts: SciFiFonts;
  slideIndex: number;
  totalSlides: number;
  sectionNumber?: string;
  fetchImage?: ImageFetcher;
  onWarning?: (message: string) => void;
}

const BODY_LINE_SPACING = 1.38;

function renderCoverSlide(slide: PptxSlide, data: CoverSlide, ctx: SlideRenderContext): void {
  const { fonts, meta } = ctx;
  const x = SCIFI_CANVAS.marginX;
  const contentW = SCIFI_CANVAS.contentWidth - 0.35;

  // Delicate vertical cyan edge hair-rail on far right (minimalist Keynote signature)
  slide.addShape("rect", {
    x: SCIFI_CANVAS.width - 0.68,
    y: 2.75,
    w: 0.018,
    h: 1.25,
    fill: { color: SCIFI_COLORS.mint, transparency: 35 },
    line: { type: "none" },
  });

  // Eyebrow tagline in crisp white/mint
  if (data.tagline) {
    const eyebrowSize = fitFontSize(data.tagline, contentW, 22, 16, 1);
    slide.addText(formatHudLabel(data.tagline), {
      x,
      y: 1.72,
      w: contentW,
      h: 0.5,
      fontFace: fonts.heading,
      fontSize: eyebrowSize,
      bold: true,
      color: SCIFI_COLORS.textPrimary,
      valign: "middle",
      margin: 0,
    });
  }

  // Hero mint-cyan title
  const coverTitleSize = fitFontSize(data.title, contentW, 46, 30, 1);
  slide.addText(data.title, {
    x,
    y: data.tagline ? 2.48 : 2.15,
    w: contentW,
    h: 1.15,
    fontFace: fonts.heading,
    fontSize: coverTitleSize,
    bold: true,
    color: SCIFI_COLORS.mint,
    valign: "middle",
    margin: 0,
  });

  // Calm subtitle / value formula
  const subSize = fitFontSize(data.subtitle, contentW, 20, 15, 2);
  slide.addText(data.subtitle, {
    x,
    y: data.tagline ? 3.82 : 3.55,
    w: contentW,
    h: 0.72,
    fontFace: fonts.body,
    fontSize: subSize,
    color: SCIFI_COLORS.textSecondary,
    lineSpacingMultiple: 1.3,
    valign: "top",
    margin: 0,
  });

  // Sleek inline metric metadata + author signature (no bulky cover cards)
  const metricSummary = data.metrics.map((m) => `${m.label} ${m.value}`).join("  ·  ");
  const authorParts = [data.author ?? meta.author, data.date ?? meta.date].filter(Boolean);
  const authorLine =
    authorParts.length > 0
      ? `-- ${authorParts.join(" · ")}  ·  ${meta.repoFullName}`
      : meta.repoFullName;

  slide.addText(authorLine, {
    x,
    y: 5.05,
    w: contentW,
    h: 0.42,
    fontFace: fonts.body,
    fontSize: 15,
    color: SCIFI_COLORS.textMuted,
    hyperlink: { url: meta.repoUrl },
    valign: "middle",
    margin: 0,
  });

  if (metricSummary) {
    const metricSize = fitFontSize(metricSummary, contentW, 13.5, 11, 1);
    slide.addText(metricSummary, {
      x,
      y: 5.56,
      w: contentW,
      h: 0.38,
      fontFace: fonts.mono,
      fontSize: metricSize,
      color: SCIFI_COLORS.textSecondary,
      valign: "middle",
      margin: 0,
    });
  }
}

function renderSectionSlide(slide: PptxSlide, data: SectionSlide, ctx: SlideRenderContext): void {
  const { fonts } = ctx;
  const x = SCIFI_CANVAS.marginX;
  const contentW = SCIFI_CANVAS.contentWidth;

  // Floating directly on the deep-space nebula canvas (zero card box!)
  // Always prefer sequential auto-numbering from renderer context so 01 / 02 / 03 never skip or miss
  const chapterNumber = ctx.sectionNumber ?? data.sectionNumber;
  if (chapterNumber) {
    slide.addText(chapterNumber, {
      x,
      y: 1.75,
      w: 3.4,
      h: 1.75,
      fontFace: fonts.heading,
      fontSize: 108,
      bold: true,
      color: SCIFI_COLORS.chapterNumeral,
      valign: "bottom",
      margin: 0,
    });
  }

  const titleY = chapterNumber ? 3.55 : 2.75;
  const titleSize = fitFontSize(data.title, contentW, 44, 30, 1);
  slide.addText(data.title, {
    x,
    y: titleY,
    w: contentW,
    h: 1.05,
    fontFace: fonts.heading,
    fontSize: titleSize,
    bold: true,
    color: SCIFI_COLORS.mint,
    valign: "middle",
    margin: 0,
  });

  if (data.lead) {
    const leadSize = fitFontSize(data.lead, contentW - 1.2, 17.5, 14, 2);
    slide.addText(data.lead, {
      x,
      y: titleY + 1.18,
      w: contentW - 1.2,
      h: 0.9,
      fontFace: fonts.body,
      fontSize: leadSize,
      color: SCIFI_COLORS.textSecondary,
      lineSpacingMultiple: BODY_LINE_SPACING,
      valign: "top",
      margin: 0,
    });
  }
}

function renderHeroMetricSlide(
  slide: PptxSlide,
  data: HeroMetricSlide,
  ctx: SlideRenderContext,
): void {
  const { fonts } = ctx;
  const x = SCIFI_CANVAS.marginX;
  const hasCallout = Boolean(data.callout);
  const topY = data.subtitle ? 2.15 : 1.88;
  const blockH = hasCallout ? 3.7 : 4.2;

  // Left: translucent ghost frame with crisp mint-cyan left rail (Definition / Thesis block)
  const leftW = 5.95;
  drawGhostFrame(slide, {
    x,
    y: topY,
    w: leftW,
    h: blockH,
    leftMintRail: true,
    fillTransparency: 55,
  });

  const leftPadX = x + 0.36;
  const leftInnerW = leftW - 0.64;
  const pointCount = data.points.length;
  const slotH = (blockH - 0.52) / pointCount;

  data.points.forEach((pt, idx) => {
    const py = topY + 0.28 + idx * slotH;
    const hSize = fitFontSize(pt.heading, leftInnerW, 15.5, 13, 1);
    slide.addText(pt.heading, {
      x: leftPadX,
      y: py,
      w: leftInnerW,
      h: 0.34,
      fontFace: fonts.heading,
      fontSize: hSize,
      bold: true,
      color: SCIFI_COLORS.mint,
      valign: "middle",
      margin: 0,
    });

    const dSize = fitFontSize(pt.detail, leftInnerW, pointCount <= 2 ? 17.5 : 15.5, 13, 2);
    slide.addText(
      parseRichTextRuns(pt.detail, {
        fontFace: fonts.body,
        fontSize: dSize,
      }),
      {
        x: leftPadX,
        y: py + 0.38,
        w: leftInnerW,
        h: slotH - 0.44,
        lineSpacingMultiple: 1.32,
        valign: "top",
        margin: 0,
      },
    );
  });

  // Right: Hero KPI/Analogy headline + compact horizontal metric pills (matches PDF P5-P7)
  const rightX = x + leftW + 0.56;
  const rightW = SCIFI_CANVAS.width - SCIFI_CANVAS.marginX - rightX;
  const primaryMetric = data.metrics[0];
  const secondaryMetrics = data.metrics.slice(1);

  if (primaryMetric) {
    slide.addText(primaryMetric.label, {
      x: rightX,
      y: topY + 0.28,
      w: rightW,
      h: 0.34,
      fontFace: fonts.heading,
      fontSize: 15,
      bold: true,
      color: SCIFI_COLORS.mint,
      valign: "middle",
      margin: 0,
    });

    const heroValSize = fitFontSize(primaryMetric.value, rightW, 44, 28, 1);
    slide.addText(primaryMetric.value, {
      x: rightX,
      y: topY + 0.72,
      w: rightW,
      h: 0.92,
      fontFace: fonts.heading,
      fontSize: heroValSize,
      bold: true,
      color: SCIFI_COLORS.textPrimary,
      valign: "middle",
      margin: 0,
    });

    if (primaryMetric.context) {
      slide.addText(primaryMetric.context, {
        x: rightX,
        y: topY + 1.66,
        w: rightW,
        h: 0.38,
        fontFace: fonts.body,
        fontSize: 14,
        color: SCIFI_COLORS.textSecondary,
        valign: "middle",
        margin: 0,
      });
    }
  }

  // Secondary compact ghost metric boxes below hero KPI
  if (secondaryMetrics.length > 0) {
    const pillY = topY + 2.26;
    const pillH = Math.min(1.22, blockH - 2.38);
    const pillGap = 0.22;
    const pillW = (rightW - pillGap * (secondaryMetrics.length - 1)) / secondaryMetrics.length;

    secondaryMetrics.forEach((m, idx) => {
      const px = rightX + idx * (pillW + pillGap);
      drawGhostFrame(slide, {
        x: px,
        y: pillY,
        w: pillW,
        h: pillH,
        fillTransparency: 58,
      });

      const vSize = fitFontSize(m.value, pillW - 0.32, 22, 15, 1);
      slide.addText(m.value, {
        x: px + 0.16,
        y: pillY + 0.14,
        w: pillW - 0.32,
        h: 0.44,
        fontFace: fonts.heading,
        fontSize: vSize,
        bold: true,
        color: SCIFI_COLORS.textPrimary,
        valign: "middle",
        margin: 0,
      });

      const lSize = fitFontSize(m.label, pillW - 0.32, 12.5, 10.5, 1);
      slide.addText(m.label, {
        x: px + 0.16,
        y: pillY + 0.62,
        w: pillW - 0.32,
        h: 0.38,
        fontFace: fonts.body,
        fontSize: lSize,
        color: SCIFI_COLORS.textSecondary,
        valign: "top",
        margin: 0,
      });
    });
  }

  if (data.callout) {
    drawBottomCallout(slide, data.callout, fonts);
  }
}

function renderBentoCardsSlide(
  slide: PptxSlide,
  data: BentoCardsSlide,
  ctx: SlideRenderContext,
): void {
  const { fonts } = ctx;
  const x = SCIFI_CANVAS.marginX;
  const contentW = SCIFI_CANVAS.contentWidth;
  const hasCallout = Boolean(data.callout);
  const topY = data.subtitle ? 2.18 : 1.85;
  const availH = (hasCallout ? SCIFI_CANVAS.calloutY - 0.38 : SCIFI_CANVAS.contentBottom) - topY;
  const count = data.cards.length;

  if (count === 3) {
    // PDF P26 style: borderless 3 columns with crisp thin mint top line
    const gap = 0.42;
    const colW = (contentW - gap * 2) / 3;

    data.cards.forEach((card, idx) => {
      const cx = x + idx * (colW + gap);
      drawHairline(slide, {
        x: cx,
        y: topY + 0.12,
        w: colW,
        color: SCIFI_COLORS.mint,
        h: 0.02,
      });

      if (card.tag) {
        slide.addText(formatHudLabel(card.tag), {
          x: cx,
          y: topY + 0.28,
          w: colW,
          h: 0.3,
          fontFace: fonts.mono,
          fontSize: 11,
          bold: true,
          color: SCIFI_COLORS.mint,
          margin: 0,
        });
      }

      const titleY = card.tag ? topY + 0.62 : topY + 0.38;
      const tSize = fitFontSize(card.title, colW, 21, 16, 1);
      slide.addText(card.title, {
        x: cx,
        y: titleY,
        w: colW,
        h: 0.46,
        fontFace: fonts.heading,
        fontSize: tSize,
        bold: true,
        color: SCIFI_COLORS.textPrimary,
        valign: "middle",
        margin: 0,
      });

      const bSize = fitFontSize(card.body, colW, 15.5, 13, 3);
      slide.addText(
        parseRichTextRuns(card.body, {
          fontFace: fonts.body,
          fontSize: bSize,
        }),
        {
          x: cx,
          y: titleY + 0.56,
          w: colW,
          h: availH - (titleY - topY) - 0.64,
          lineSpacingMultiple: BODY_LINE_SPACING,
          valign: "top",
          margin: 0,
        },
      );
    });
  } else {
    // PDF P25/P30 style: clean 2x2 ghost-bordered transparent grid (zero heavy top bars!)
    const gapX = 0.36;
    const gapY = 0.3;
    const cardW = (contentW - gapX) / 2;
    const cardH = (availH - gapY) / 2;

    data.cards.forEach((card, idx) => {
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const cx = x + col * (cardW + gapX);
      const cy = topY + row * (cardH + gapY);

      drawGhostFrame(slide, {
        x: cx,
        y: cy,
        w: cardW,
        h: cardH,
        fillTransparency: 58,
      });

      const hasTag = Boolean(card.tag);
      if (card.tag) {
        slide.addText(formatHudLabel(card.tag), {
          x: cx + 0.3,
          y: cy + 0.22,
          w: cardW - 0.6,
          h: 0.28,
          fontFace: fonts.mono,
          fontSize: 11.5,
          bold: true,
          color: SCIFI_COLORS.mint,
          margin: 0,
        });
      }

      const titleY = hasTag ? cy + 0.54 : cy + 0.28;
      const tSize = fitFontSize(card.title, cardW - 0.6, 19.5, 15, 1);
      slide.addText(card.title, {
        x: cx + 0.3,
        y: titleY,
        w: cardW - 0.6,
        h: 0.42,
        fontFace: fonts.heading,
        fontSize: tSize,
        bold: true,
        color: SCIFI_COLORS.textPrimary,
        valign: "middle",
        margin: 0,
      });

      const bodyY = titleY + 0.5;
      const bSize = fitFontSize(card.body, cardW - 0.6, 14.5, 12.5, 2);
      slide.addText(
        parseRichTextRuns(card.body, {
          fontFace: fonts.body,
          fontSize: bSize,
        }),
        {
          x: cx + 0.3,
          y: bodyY,
          w: cardW - 0.6,
          h: cardH - (bodyY - cy) - 0.18,
          lineSpacingMultiple: 1.32,
          valign: "top",
          margin: 0,
        },
      );
    });
  }

  if (data.callout) {
    drawBottomCallout(slide, data.callout, fonts);
  }
}

async function renderCodeDemoSlide(
  slide: PptxSlide,
  data: CodeDemoSlide,
  ctx: SlideRenderContext,
): Promise<void> {
  const { fonts, onWarning } = ctx;
  const x = SCIFI_CANVAS.marginX;
  const hasCallout = Boolean(data.callout);
  const topY = data.subtitle ? 2.08 : 1.82;
  const availH = (hasCallout ? SCIFI_CANVAS.calloutY - 0.34 : SCIFI_CANVAS.contentBottom) - topY;

  // Left: clean borderless hairline-separated explanation rows (PDF P16 right-column aesthetic)
  const leftW = 4.35;
  const count = data.highlights.length;
  const slotH = availH / count;

  data.highlights.forEach((item, idx) => {
    const ry = topY + idx * slotH;
    if (idx > 0) {
      drawHairline(slide, { x, y: ry, w: leftW, color: SCIFI_COLORS.ruleLine });
    }

    const hSize = fitFontSize(item.heading, leftW, 17, 13.5, 1);
    slide.addText(item.heading, {
      x,
      y: ry + 0.14,
      w: leftW,
      h: 0.38,
      fontFace: fonts.heading,
      fontSize: hSize,
      bold: true,
      color: SCIFI_COLORS.textPrimary,
      valign: "middle",
      margin: 0,
    });

    const dSize = fitFontSize(item.detail, leftW, 14, 12, 3);
    slide.addText(
      parseRichTextRuns(item.detail, {
        fontFace: fonts.body,
        fontSize: dSize,
        baseColor: SCIFI_COLORS.textSecondary,
        boldColor: SCIFI_COLORS.textPrimary,
      }),
      {
        x,
        y: ry + 0.56,
        w: leftW,
        h: slotH - 0.64,
        lineSpacingMultiple: 1.32,
        valign: "top",
        margin: 0,
      },
    );
  });

  // Right: minimalist translucent Shiki code frame (no toy traffic-light dots)
  const termX = x + leftW + 0.42;
  const termW = SCIFI_CANVAS.width - SCIFI_CANVAS.marginX - termX;
  const termH = availH;

  slide.addShape("roundRect", {
    x: termX,
    y: topY,
    w: termW,
    h: termH,
    rectRadius: 0.08,
    fill: { color: SCIFI_COLORS.terminalBg, transparency: 18 },
    line: { color: SCIFI_COLORS.borderSubtle, width: 0.9 },
  });

  const barH = 0.42;
  drawHairline(slide, {
    x: termX + 0.2,
    y: topY + barH,
    w: termW - 0.4,
    color: SCIFI_COLORS.ruleLine,
  });

  slide.addText(data.code.filename ?? `snippet.${data.code.language}`, {
    x: termX + 0.24,
    y: topY + 0.06,
    w: termW - 1.4,
    h: 0.32,
    fontFace: fonts.mono,
    fontSize: 10.5,
    color: SCIFI_COLORS.textSecondary,
    valign: "middle",
    margin: 0,
  });

  slide.addText(data.code.language.toUpperCase(), {
    x: termX + termW - 1.15,
    y: topY + 0.06,
    w: 0.92,
    h: 0.32,
    fontFace: fonts.mono,
    fontSize: 10,
    bold: true,
    color: SCIFI_COLORS.mint,
    align: "right",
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
    x: termX + 0.24,
    y: topY + barH + 0.16,
    w: termW - 0.48,
    h: termH - barH - 0.3,
    valign: "top",
    paraSpaceAfter: 2.5,
    margin: 0,
  });

  if (data.callout) {
    drawBottomCallout(slide, data.callout, fonts);
  }
}

async function renderDiagramFocusSlide(
  slide: PptxSlide,
  data: DiagramFocusSlide,
  ctx: SlideRenderContext,
): Promise<void> {
  const { fonts, fetchImage = fetchSafeImage, onWarning } = ctx;
  const x = SCIFI_CANVAS.marginX;
  const contentW = SCIFI_CANVAS.contentWidth;
  const topY = data.subtitle ? 2.08 : 1.82;
  const viewportH = 3.15;
  const viewportBox = { x, y: topY, w: contentW, h: viewportH };

  let renderedImage = false;
  if (data.diagram.imageUrl) {
    const fetched = await fetchImage(data.diagram.imageUrl, onWarning);
    if (fetched) {
      drawGhostFrame(slide, {
        ...viewportBox,
        fillTransparency: 48,
      });
      const imgPadX = 0.28;
      const imgPadY = 0.2;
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

  // Bottom takeaways: if explicit callout is given, render crisp mint-bar callout + subtle takeaways above;
  // otherwise promote the first takeaway into the iconic mint-bar callout when 2 takeaways, or show clean hairline strip
  const stripY = topY + viewportH + 0.16;
  const count = data.takeaways.length;
  const gap = 0.36;
  const colW = (contentW - gap * (count - 1)) / count;

  if (data.callout) {
    drawHairline(slide, { x, y: stripY, w: contentW, color: SCIFI_COLORS.ruleLine });
    data.takeaways.forEach((item, idx) => {
      const cx = x + idx * (colW + gap);
      const tSize = fitFontSize(item, colW, 13, 11.5, 2);
      slide.addText(
        parseRichTextRuns(item, {
          fontFace: fonts.body,
          fontSize: tSize,
          baseColor: SCIFI_COLORS.textSecondary,
        }),
        {
          x: cx,
          y: stripY + 0.12,
          w: colW,
          h: 0.72,
          lineSpacingMultiple: 1.25,
          valign: "top",
          margin: 0,
        },
      );
    });
    drawBottomCallout(slide, data.callout, fonts, SCIFI_CANVAS.calloutY + 0.04);
  } else {
    drawHairline(slide, { x, y: stripY, w: contentW, color: SCIFI_COLORS.ruleLine });
    data.takeaways.forEach((item, idx) => {
      const cx = x + idx * (colW + gap);
      slide.addShape("rect", {
        x: cx,
        y: stripY + 0.24,
        w: 0.035,
        h: 0.42,
        fill: { color: SCIFI_COLORS.mint },
        line: { type: "none" },
      });
      const tSize = fitFontSize(item, colW - 0.18, 13.5, 11.5, 2);
      slide.addText(
        parseRichTextRuns(item, {
          fontFace: fonts.body,
          fontSize: tSize,
        }),
        {
          x: cx + 0.16,
          y: stripY + 0.16,
          w: colW - 0.16,
          h: 0.9,
          lineSpacingMultiple: 1.28,
          valign: "middle",
          margin: 0,
        },
      );
    });
  }
}

function renderCompareSplitSlide(
  slide: PptxSlide,
  data: CompareSplitSlide,
  ctx: SlideRenderContext,
): void {
  const { fonts } = ctx;
  const x = SCIFI_CANVAS.marginX;
  const contentW = SCIFI_CANVAS.contentWidth;
  const hasCallout = Boolean(data.callout);
  const topY = data.subtitle ? 2.1 : 1.85;
  const availH = (hasCallout ? SCIFI_CANVAS.calloutY - 0.36 : SCIFI_CANVAS.contentBottom) - topY;
  const gap = 0.42;
  const colW = (contentW - gap) / 2;

  // PDF P11 / P28 style: subtle left frame vs crisp mint-cyan highlighted right frame
  const columns = [
    {
      x,
      col: data.left,
      highlight: data.left.tone === "positive" && data.right.tone !== "positive",
    },
    {
      x: x + colW + gap,
      col: data.right,
      highlight: data.right.tone === "positive" || data.left.tone === "negative",
    },
  ];

  for (const { x: cx, col, highlight } of columns) {
    drawGhostFrame(slide, {
      x: cx,
      y: topY,
      w: colW,
      h: availH,
      accentBorder: highlight,
      fillTransparency: highlight ? 44 : 58,
    });

    const headingSize = fitFontSize(col.heading, colW - 0.64, 20, 15.5, 1);
    slide.addText(col.heading, {
      x: cx + 0.32,
      y: topY + 0.24,
      w: colW - 0.64,
      h: 0.48,
      fontFace: fonts.heading,
      fontSize: headingSize,
      bold: true,
      color: highlight ? SCIFI_COLORS.mint : SCIFI_COLORS.textPrimary,
      valign: "middle",
      margin: 0,
    });

    drawHairline(slide, {
      x: cx + 0.32,
      y: topY + 0.82,
      w: colW - 0.64,
      color: SCIFI_COLORS.ruleLine,
    });

    const itemTop = topY + 0.94;
    const itemAreaH = availH - 1.12;
    const itemCount = col.items.length;
    const itemH = itemAreaH / itemCount;

    col.items.forEach((text, idx) => {
      const iy = itemTop + idx * itemH;
      if (idx > 0) {
        drawHairline(slide, {
          x: cx + 0.32,
          y: iy,
          w: colW - 0.64,
          color: SCIFI_COLORS.borderSubtle,
        });
      }

      const itemSize = fitFontSize(text, colW - 0.72, 15, 12.5, 2);
      slide.addText(
        parseRichTextRuns(text, {
          fontFace: fonts.body,
          fontSize: itemSize,
          baseColor: highlight ? SCIFI_COLORS.textPrimary : SCIFI_COLORS.textBody,
          boldColor: SCIFI_COLORS.textPrimary,
        }),
        {
          x: cx + 0.32,
          y: iy + 0.06,
          w: colW - 0.64,
          h: itemH - 0.12,
          lineSpacingMultiple: 1.28,
          valign: "middle",
          margin: 0,
        },
      );
    });
  }

  if (data.callout) {
    drawBottomCallout(slide, data.callout, fonts);
  }
}

function renderTakeawayCtaSlide(
  slide: PptxSlide,
  data: TakeawayCtaSlide,
  ctx: SlideRenderContext,
): void {
  const { fonts } = ctx;
  const x = SCIFI_CANVAS.marginX;
  const contentW = SCIFI_CANVAS.contentWidth;

  // Upper zone: clean hairline-separated conclusions (PDF P32 minimalist clarity)
  const listTop = 1.72;
  const listH = 2.7;
  const count = data.conclusions.length;
  const rowH = listH / count;

  data.conclusions.forEach((conclusion, idx) => {
    const ry = listTop + idx * rowH;
    drawHairline(slide, { x, y: ry, w: contentW, color: SCIFI_COLORS.ruleLine });

    slide.addShape("rect", {
      x,
      y: ry + rowH / 2 - 0.16,
      w: 0.04,
      h: 0.32,
      fill: { color: SCIFI_COLORS.mint },
      line: { type: "none" },
    });

    const cSize = fitFontSize(conclusion, contentW - 0.32, 18.5, 14, 1);
    slide.addText(
      parseRichTextRuns(conclusion, {
        fontFace: fonts.heading,
        fontSize: cSize,
        baseColor: SCIFI_COLORS.textPrimary,
        boldColor: SCIFI_COLORS.mint,
      }),
      {
        x: x + 0.24,
        y: ry + 0.06,
        w: contentW - 0.24,
        h: rowH - 0.12,
        valign: "middle",
        margin: 0,
      },
    );
  });

  drawHairline(slide, { x, y: listTop + listH, w: contentW, color: SCIFI_COLORS.ruleLine });

  // Lower zone: restrained ghost GitHub repo bar + inline use-case tags
  const cardY = 4.76;
  const cardH = 1.48;
  drawGhostFrame(slide, {
    x,
    y: cardY,
    w: contentW,
    h: cardH,
    accentBorder: true,
    fillTransparency: 46,
  });

  const leftColW = data.repoCard.command ? 6.5 : contentW - 0.64;
  const repoSize = fitFontSize(data.repoCard.fullName, leftColW, 20, 15, 1);
  slide.addText(data.repoCard.fullName, {
    x: x + 0.32,
    y: cardY + 0.2,
    w: leftColW,
    h: 0.4,
    fontFace: fonts.mono,
    fontSize: repoSize,
    bold: true,
    color: SCIFI_COLORS.mint,
    valign: "middle",
    margin: 0,
  });

  slide.addText(data.repoCard.summary, {
    x: x + 0.32,
    y: cardY + 0.64,
    w: leftColW,
    h: 0.36,
    fontFace: fonts.body,
    fontSize: 13.5,
    color: SCIFI_COLORS.textBody,
    valign: "middle",
    margin: 0,
  });

  slide.addText(data.repoCard.url, {
    x: x + 0.32,
    y: cardY + 1.04,
    w: leftColW,
    h: 0.3,
    fontFace: fonts.mono,
    fontSize: 11.5,
    color: SCIFI_COLORS.mintSoft,
    hyperlink: { url: data.repoCard.url },
    valign: "middle",
    margin: 0,
  });

  if (data.repoCard.command) {
    const cmdX = x + leftColW + 0.4;
    const cmdW = contentW - leftColW - 0.72;
    slide.addShape("roundRect", {
      x: cmdX,
      y: cardY + 0.42,
      w: cmdW,
      h: 0.64,
      rectRadius: 0.06,
      fill: { color: SCIFI_COLORS.terminalBg, transparency: 15 },
      line: { color: SCIFI_COLORS.borderSubtle, width: 0.8 },
    });
    const cmdText = `$ ${data.repoCard.command}`;
    const cmdSize = fitFontSize(cmdText, cmdW - 0.32, 11.5, 9, 1);
    slide.addText(cmdText, {
      x: cmdX + 0.16,
      y: cardY + 0.44,
      w: cmdW - 0.32,
      h: 0.6,
      fontFace: fonts.mono,
      fontSize: cmdSize,
      color: SCIFI_COLORS.mintSoft,
      valign: "middle",
      margin: 0,
    });
  }

  // Subtle inline use-case tags beneath the GitHub strip
  const tagsLine = data.useCaseTags.join("   ·   ");
  const tagsLabel = ctx.meta.language === "zh" ? "适用场景：" : "Use Cases: ";
  slide.addText(
    [
      {
        text: tagsLabel,
        options: { fontFace: fonts.body, fontSize: 12.5, color: SCIFI_COLORS.textMuted },
      },
      {
        text: tagsLine,
        options: { fontFace: fonts.body, fontSize: 12.5, color: SCIFI_COLORS.textSecondary },
      },
    ],
    {
      x,
      y: 6.42,
      w: contentW - 0.8,
      h: 0.34,
      valign: "middle",
      margin: 0,
    },
  );
}

export async function renderSciFiSlide(
  pptx: PptxPresentation,
  slideData: DeckSlide,
  ctx: SlideRenderContext,
): Promise<PptxSlide> {
  const slide = pptx.addSlide({ masterName: SCIFI_MASTER_NAME });

  const isCover = slideData.layout === "cover";
  const isSection = slideData.layout === "section";

  if (!isCover && !isSection) {
    drawSlideHeader(slide, {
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

  drawSlideFooter(slide, {
    slideIndex: ctx.slideIndex,
    fonts: ctx.fonts,
  });

  slide.addNotes(slideData.speakerNotes);
  return slide;
}
