import type { DiagramFocusSlide } from "../schema/index.js";
import { drawSciFiCard } from "../theme/scifi/hud.js";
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

  // Synthesize 3 clean fallback nodes from takeaways so rendering never breaks
  const synthesized: FlowNode[] = slide.takeaways.slice(0, 3).map((item, idx) => ({
    label: `Stage 0${idx + 1}`,
    sublabel: item.slice(0, 26),
  }));

  while (synthesized.length < 3) {
    const step = synthesized.length + 1;
    synthesized.push({
      label: `Node 0${step}`,
      sublabel: slide.title.slice(0, 24),
    });
  }

  return synthesized;
}

export function drawVectorFlowDiagram(
  slide: PptxSlide,
  nodes: FlowNode[],
  bounds: { x: number; y: number; w: number; h: number },
  fonts: SciFiFonts,
): void {
  const count = Math.max(3, Math.min(5, nodes.length));
  const safeNodes = nodes.slice(0, count);
  const padX = 0.36;
  const arrowGap = count === 5 ? 0.36 : 0.48;
  const innerW = bounds.w - padX * 2;
  const nodeW = (innerW - arrowGap * (count - 1)) / count;
  const nodeH = Math.min(2.15, bounds.h - 0.85);
  const nodeY = bounds.y + (bounds.h - nodeH) / 2 + 0.08;

  // Header telemetry inside diagram viewport
  slide.addText("VECTOR ARCHITECTURE // AUTO-GENERATED FLOW", {
    x: bounds.x + 0.24,
    y: bounds.y + 0.14,
    w: 5.5,
    h: 0.24,
    fontFace: fonts.mono,
    fontSize: 9,
    color: SCIFI_COLORS.textMuted,
    charSpacing: 1.2,
    margin: 0,
  });

  safeNodes.forEach((node, idx) => {
    const nodeX = bounds.x + padX + idx * (nodeW + arrowGap);
    const accent = idx % 2 === 0 ? SCIFI_COLORS.cyan : SCIFI_COLORS.purple;

    drawSciFiCard(slide, {
      x: nodeX,
      y: nodeY,
      w: nodeW,
      h: nodeH,
      accentColor: accent,
      fillColor: SCIFI_COLORS.surface,
      borderColor: idx % 2 === 0 ? SCIFI_COLORS.borderCyan : SCIFI_COLORS.purple,
      topAccent: true,
    });

    // Step badge
    slide.addText(String(idx + 1).padStart(2, "0"), {
      x: nodeX + 0.16,
      y: nodeY + 0.18,
      w: 0.6,
      h: 0.3,
      fontFace: fonts.mono,
      fontSize: 12,
      bold: true,
      color: accent === SCIFI_COLORS.cyan ? SCIFI_COLORS.cyan : SCIFI_COLORS.purpleSoft,
      margin: 0,
    });

    // Node label
    slide.addText(node.label, {
      x: nodeX + 0.16,
      y: nodeY + 0.52,
      w: nodeW - 0.32,
      h: 0.65,
      fontFace: fonts.heading,
      fontSize: count === 5 ? 13.5 : 15,
      bold: true,
      color: SCIFI_COLORS.textPrimary,
      valign: "middle",
      margin: 0,
    });

    if (node.sublabel) {
      slide.addText(node.sublabel, {
        x: nodeX + 0.16,
        y: nodeY + 1.2,
        w: nodeW - 0.32,
        h: nodeH - 1.32,
        fontFace: fonts.body,
        fontSize: count === 5 ? 10.5 : 11.5,
        color: SCIFI_COLORS.textSecondary,
        valign: "top",
        margin: 0,
      });
    }

    // Arrow connector to next node
    if (idx < count - 1) {
      const arrowX = nodeX + nodeW + 0.06;
      const arrowW = arrowGap - 0.12;
      const arrowH = 0.24;
      const arrowY = nodeY + nodeH / 2 - arrowH / 2;
      slide.addShape("rightArrow", {
        x: arrowX,
        y: arrowY,
        w: arrowW,
        h: arrowH,
        fill: { color: SCIFI_COLORS.cyan, transparency: 15 },
        line: { type: "none" },
      });
    }
  });
}
