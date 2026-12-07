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
 * Estimates horizontal visual width in CJK-character units.
 * Full-width / CJK glyphs count as 1.0; ASCII / half-width glyphs count as 0.55.
 */
export function visualLength(text: string): number {
  let width = 0;
  for (const ch of text.trim()) {
    width += CJK_OR_FULLWIDTH_REGEX.test(ch) ? 1 : 0.55;
  }
  return Math.round(width * 10) / 10;
}

export function hasTrailingPeriod(text: string): boolean {
  const trimmed = text.trim();
  return /[。\.]$/.test(trimmed) && !trimmed.endsWith("...");
}

export function hasManualListPrefix(text: string): boolean {
  return /^(?:[-*•▪▸◆✓✕]\s+|\d{1,2}[.)、]\s*|0\d\s+)/.test(text.trim());
}

export function hasMechanicalPrefix(text: string): boolean {
  const trimmed = text.trim();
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
  speakerNotesMin: 10,
  speakerNotesMax: 500,
  authorMax: 30,
  dateMax: 24,
  taglineMax: 40,

  // Visual-width ceilings (CJK-equivalent units) to guarantee zero overflow & clean line counts
  coverTitleVisualMax: 22,
  slideTitleVisualMax: 24,
  subtitleVisualMax: 44,
  taglineVisualMax: 28,
  sectionLeadVisualMax: 48,
  coverMetricValueVisualMax: 10,
  heroPointHeadingVisualMax: 14,
  heroPointDetailVisualMax: 44,
  heroMetricValueVisualMax: 10,
  heroMetricLabelVisualMax: 16,
  heroMetricContextVisualMax: 26,
  bentoCardTitleVisualMax: 14,
  bentoCardBodyVisualMax: 48,
  codeHighlightHeadingVisualMax: 14,
  codeHighlightDetailVisualMax: 42,
  diagramNodeLabelVisualMax: 14,
  diagramNodeSublabelVisualMax: 24,
  diagramTakeawayVisualMax: 36,
  compareHeadingVisualMax: 16,
  compareItemVisualMax: 34,
  ctaConclusionVisualMax: 40,
  ctaUseCaseVisualMax: 10,
  slideTotalBodyVisualMax: 220,

  outlineSlidesMin: 3,
  outlineSlidesMax: 20,
  outlineKeyPointsMin: 1,
  outlineKeyPointsMax: 6,
  outlineKeyPointMax: 80,

  coverMetricsMin: 1,
  coverMetricsMax: 4,

  sectionLeadMax: 72,

  heroPointsMin: 1,
  heroPointsMax: 3,
  heroPointHeadingMax: 20,
  heroPointDetailMax: 52,
  heroMetricsMin: 2,
  heroMetricsMax: 3,

  bentoCardsMin: 3,
  bentoCardsMax: 4,
  bentoCardTagMax: 14,
  bentoCardTitleMax: 18,
  bentoCardBodyMax: 60,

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
  compareItemMax: 48,

  ctaConclusionsMin: 1,
  ctaConclusionsMax: 3,
  ctaConclusionMax: 56,
  ctaUseCasesMin: 2,
  ctaUseCasesMax: 5,
  ctaUseCaseMax: 18,
} as const;

export const SLIDE_TYPOGRAPHY_RULES: Record<LayoutType, string> = {
  cover:
    "Single-line title <= 22 visual chars (no trailing period), 1-line subtitle <= 44 visual chars, optional clean tagline (no SYS // or numeric prefix), 1-4 concise metric pills (value <= 10 visual chars).",
  section:
    "Clean single-line chapter title <= 24 visual chars (no period, no 01/02 number prefix), optional clean sectionLabel (e.g. '核心架构', no '01 //'), 1-2 line transition lead <= 48 visual chars.",
  "hero-metric":
    "1-3 left points (heading <= 14 visual chars, detail <= 44 visual chars, <= 2 lines, no 01/02 prefixes) paired with 2-3 right KPI cards (value <= 10 visual chars, label <= 16 visual chars).",
  "bento-cards":
    "3 or 4 balanced cards; optional short tag without numeric prefix, each title <= 14 visual chars (no period) and body <= 48 visual chars (<= 3 lines); keep sibling card lengths visually even.",
  "code-demo":
    "1-3 left highlights (detail <= 42 visual chars, no 01/02 prefixes) + 8-12 lines of crisp code (hard max 14 lines, every line <= 76 chars so zero horizontal wrapping occurs).",
  "diagram-focus":
    "3-5 flowNodes (label <= 14 visual chars, sublabel <= 24 visual chars, no 01/02 prefixes) + 2-3 bottom takeaways (each <= 36 visual chars, <= 2 lines).",
  "compare-split":
    "Left & right columns must stay visually balanced (item count difference <= 1, 1-4 items each, every item <= 34 visual chars, no manual bullet or numeric prefixes).",
  "takeaway-cta":
    "1-3 conclusions (each <= 40 visual chars, no manual numbering) + concise GitHub repoCard + 2-5 short useCaseTags (each <= 10 visual chars).",
};
