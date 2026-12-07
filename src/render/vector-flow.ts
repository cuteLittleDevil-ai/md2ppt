import type { DiagramFocusSlide } from "../schema/index.js";
import { drawHairline, fitFontSize, parseRichTextRuns } from "../theme/scifi/hud.js";
import { SCIFI_COLORS, type SciFiFonts } from "../theme/scifi/tokens.js";
import type { PptxSlide } from "./pptx-types.js";

export interface FlowNode {
  label: string;
  sublabel?: string;
}

export function resolveFallbackFlowNodes(slide: DiagramFocusSlide): FlowNode[] {
  if (slide.diagram.flowNodes && slide.diagram.flowNodes.length >= 3) {
    return slide.diagram.flowNodes.slice(0, 5);
  }

  const synthesized: FlowNode[] = slide.takeaways.slice(0, 3).map((item, idx) => ({
    label: `阶段 ${idx + 1}`,
    sublabel: item.slice(0, 24),
  }));

  while (synthesized.length < 3) {
    const step = synthesized.length + 1;
    synthesized.push({
      label: `节点 ${step}`,
      sublabel: slide.title.slice(0, 22),
    });
  }

  return synthesized;
}

/**
 * Renders a Keynote-grade borderless horizontal step flow (thin top rules + crisp mint "→" arrows),
 * inspired by clean minimalist slide typography.
 */
export function drawVectorFlowDiagram(
  slide: PptxSlide,
  nodes: FlowNode[],
  bounds: { x: number; y: number; w: number; h: number },
  fonts: SciFiFonts,
): void {
  const count = Math.max(3, Math.min(5, nodes.length));
  const safeNodes = nodes.slice(0, count);
  const arrowGap = count >= 5 ? 0.34 : 0.48;
  const colW = (bounds.w - arrowGap * (count - 1)) / count;
  const ruleY = bounds.y + 0.32;

  safeNodes.forEach((node, idx) => {
    const colX = bounds.x + idx * (colW + arrowGap);
    const isFinal = idx === count - 1;

    // Clean thin top horizontal rule (final step highlighted in mint cyan)
    drawHairline(slide, {
      x: colX,
      y: ruleY,
      w: colW,
      color: isFinal ? SCIFI_COLORS.mint : SCIFI_COLORS.border,
      h: isFinal ? 0.024 : 0.014,
    });

    // Stage title
    const labelSize = fitFontSize(node.label, colW, count >= 5 ? 16 : 20, 13.5, 1);
    slide.addText(node.label, {
      x: colX,
      y: ruleY + 0.24,
      w: colW,
      h: 0.5,
      fontFace: fonts.heading,
      fontSize: labelSize,
      bold: true,
      color: SCIFI_COLORS.textPrimary,
      valign: "middle",
      margin: 0,
    });

    // Stage description
    if (node.sublabel) {
      const subSize = fitFontSize(node.sublabel, colW, count >= 5 ? 13 : 15, 11.5, 3);
      slide.addText(
        parseRichTextRuns(node.sublabel, {
          fontFace: fonts.body,
          fontSize: subSize,
          baseColor: SCIFI_COLORS.textSecondary,
          boldColor: SCIFI_COLORS.textPrimary,
        }),
        {
          x: colX,
          y: ruleY + 0.84,
          w: colW,
          h: Math.max(1.2, bounds.h - 1.3),
          lineSpacingMultiple: 1.35,
          valign: "top",
          margin: 0,
        },
      );
    }

    // Crisp mint-cyan text arrow between stages
    if (idx < count - 1) {
      slide.addText("→", {
        x: colX + colW,
        y: ruleY + 0.22,
        w: arrowGap,
        h: 0.5,
        fontFace: fonts.mono,
        fontSize: 18,
        bold: true,
        color: SCIFI_COLORS.mint,
        align: "center",
        valign: "middle",
        margin: 0,
      });
    }
  });
}
