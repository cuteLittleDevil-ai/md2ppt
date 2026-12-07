export const LAYOUT_TYPES = [
  "cover",
  "section",
  "hero-metric",
  "bento-cards",
  "code-demo",
  "diagram-focus",
  "compare-split",
  "takeaway-cta",
] as const;

export type LayoutType = (typeof LAYOUT_TYPES)[number];

const CJK_OR_FULLWIDTH_REGEX =
  /[\u3000-\u303F\u3400-\u4DBF\u4E00-\u9FFF\uF900-\uFAFF\uFF00-\uFFEF]/;

/**
 * Strips inline **bold** markdown markers before measuring visual width.
 */
export function stripBoldMarkers(text: string): string {
  return text.replace(/\*\*([^*]+)\*\*/g, "$1");
}

/**
 * Estimates horizontal visual width in CJK-character units.
 * Full-width / CJK glyphs count as 1.0; ASCII / half-width glyphs count as 0.55.
 */
export function visualLength(text: string): number {
  let width = 0;
  for (const ch of stripBoldMarkers(text).trim()) {
    width += CJK_OR_FULLWIDTH_REGEX.test(ch) ? 1 : 0.55;
  }
  return Math.round(width * 10) / 10;
}

export function hasTrailingPeriod(text: string): boolean {
  const trimmed = stripBoldMarkers(text).trim();
  return /[。\.]$/.test(trimmed) && !trimmed.endsWith("...");
}

export function hasManualListPrefix(text: string): boolean {
  return /^(?:[-*•▪▸◆✓✕]\s+|\d{1,2}[.)、]\s*|0\d\s+)/.test(stripBoldMarkers(text).trim());
}

export function hasMechanicalPrefix(text: string): boolean {
  const trimmed = stripBoldMarkers(text).trim();
  return (
    /^(?:SYS|SECTION|MD2PPT|MODULE|NODE|STEP)\s*\/\//i.test(trimmed) ||
    /^\d{1,2}\s*\/\/\s*/.test(trimmed) ||
    /^\d{2}(?:\s+|$)/.test(trimmed)
  );
}

export const TEXT_BUDGETS = {
  // Raw character ceilings
  titleMax: 28,
  subtitleMax: 64,
  sectionLabelMax: 24,
  calloutMax: 56,
  speakerNotesMin: 10,
  speakerNotesMax: 500,
  authorMax: 30,
  dateMax: 24,
  taglineMax: 40,

  // Tightened Keynote-grade visual-width ceilings (>= 45% whitespace)
  coverTitleVisualMax: 20,
  slideTitleVisualMax: 22,
  subtitleVisualMax: 42,
  calloutVisualMax: 36,
  taglineVisualMax: 26,
  sectionLeadVisualMax: 44,
  coverMetricValueVisualMax: 10,
  heroPointHeadingVisualMax: 14,
  heroPointDetailVisualMax: 40,
  heroMetricValueVisualMax: 12,
  heroMetricLabelVisualMax: 16,
  heroMetricContextVisualMax: 24,
  bentoCardTitleVisualMax: 14,
  bentoCardBodyVisualMax: 42,
  codeHighlightHeadingVisualMax: 14,
  codeHighlightDetailVisualMax: 38,
  diagramNodeLabelVisualMax: 14,
  diagramNodeSublabelVisualMax: 24,
  diagramTakeawayVisualMax: 36,
  compareHeadingVisualMax: 16,
  compareItemVisualMax: 32,
  ctaConclusionVisualMax: 38,
  ctaUseCaseVisualMax: 10,
  slideTotalBodyVisualMax: 170,

  outlineSlidesMin: 3,
  outlineSlidesMax: 20,
  outlineKeyPointsMin: 1,
  outlineKeyPointsMax: 6,
  outlineKeyPointMax: 80,

  coverMetricsMin: 1,
  coverMetricsMax: 4,

  sectionLeadMax: 68,

  heroPointsMin: 1,
  heroPointsMax: 3,
  heroPointHeadingMax: 20,
  heroPointDetailMax: 50,
  heroMetricsMin: 2,
  heroMetricsMax: 3,

  bentoCardsMin: 3,
  bentoCardsMax: 4,
  bentoCardTagMax: 14,
  bentoCardTitleMax: 18,
  bentoCardBodyMax: 56,

  codeHighlightsMin: 1,
  codeHighlightsMax: 3,
  codeMaxLines: 14,
  codeMaxLineChars: 76,

  diagramFlowNodesMin: 3,
  diagramFlowNodesMax: 5,
  diagramTakeawaysMin: 2,
  diagramTakeawaysMax: 3,
  diagramTakeawayMax: 56,

  compareItemsMin: 1,
  compareItemsMax: 4,
  compareItemMax: 46,

  ctaConclusionsMin: 1,
  ctaConclusionsMax: 3,
  ctaConclusionMax: 54,
  ctaUseCasesMin: 2,
  ctaUseCasesMax: 5,
  ctaUseCaseMax: 18,
} as const;

export const SLIDE_TYPOGRAPHY_RULES: Record<LayoutType, string> = {
  cover:
    "Minimalist hero cover: optional short eyebrow tagline (<= 26 visual chars), 1-line mint-cyan title <= 20 visual chars (no period), 1-line value formula/subtitle <= 42 visual chars, 1-4 concise inline repo metrics.",
  section:
    "Floating deep-space divider: optional low-contrast 2-digit sectionNumber ('01', '02', ...), giant mint-cyan chapter title <= 22 visual chars (no period), brief 1-line lead <= 44 visual chars.",
  "hero-metric":
    "Definition + Analogy/KPI split: left translucent mint-accent box with 1-3 short sentences (supports **bold** keywords, each <= 40 visual chars); right big pure-white headline KPI/analogy + 2-3 compact flow/metric pills; optional bottom callout <= 36 visual chars.",
  "bento-cards":
    "Airy minimalist grid: 3 borderless thin-top-line columns OR 4 subtle ghost-bordered cards; each title <= 14 visual chars, concise 1-2 line body <= 42 visual chars (supports **bold**); optional bottom callout <= 36 visual chars.",
  "code-demo":
    "Borderless hairline-separated left explanation (1-3 items, each <= 38 visual chars) + clean translucent Shiki code terminal (8-12 lines, hard max 14 lines, <= 76 chars/line); optional bottom callout.",
  "diagram-focus":
    "Borderless horizontal 3-5 step arrow flow (thin top rules + mint '→' arrows, label <= 14 visual chars, sublabel <= 24 visual chars) + bottom mint-bar takeaway callout / concise takeaways.",
  "compare-split":
    "Left subtle dark-bordered frame vs right mint-cyan accented frame (balanced item count diff <= 1, 1-4 hairline-separated items each, <= 32 visual chars); optional bottom callout <= 36 visual chars.",
  "takeaway-cta":
    "Minimalist closing slide: punchy mint-cyan headline, 1-3 hairline-separated actionable conclusions (<= 38 visual chars), and a clean bottom GitHub strip + 2-5 short useCaseTags.",
};
