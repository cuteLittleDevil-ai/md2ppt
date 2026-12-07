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

export const TEXT_BUDGETS = {
  titleMax: 28,
  subtitleMax: 64,
  sectionLabelMax: 24,
  speakerNotesMin: 10,
  speakerNotesMax: 500,
  authorMax: 30,
  dateMax: 24,
  taglineMax: 40,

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
  codeMaxLineChars: 84,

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
