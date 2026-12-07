import { z } from "zod";
import { TEXT_BUDGETS } from "./budgets.js";

const SlideBaseFields = {
  id: z.string().trim().min(1).max(32),
  sectionLabel: z.string().trim().min(1).max(TEXT_BUDGETS.sectionLabelMax).optional(),
  title: z.string().trim().min(1).max(TEXT_BUDGETS.titleMax),
  speakerNotes: z
    .string()
    .trim()
    .min(TEXT_BUDGETS.speakerNotesMin)
    .max(TEXT_BUDGETS.speakerNotesMax),
};

export const CoverMetricPillSchema = z.object({
  label: z.string().trim().min(1).max(16),
  value: z.string().trim().min(1).max(20),
});

export const CoverSlideSchema = z.object({
  ...SlideBaseFields,
  layout: z.literal("cover"),
  subtitle: z.string().trim().min(1).max(TEXT_BUDGETS.subtitleMax),
  metrics: z
    .array(CoverMetricPillSchema)
    .min(TEXT_BUDGETS.coverMetricsMin)
    .max(TEXT_BUDGETS.coverMetricsMax),
  author: z.string().trim().min(1).max(TEXT_BUDGETS.authorMax).optional(),
  date: z.string().trim().min(1).max(TEXT_BUDGETS.dateMax).optional(),
  tagline: z.string().trim().min(1).max(TEXT_BUDGETS.taglineMax).optional(),
});

export const SectionSlideSchema = z.object({
  ...SlideBaseFields,
  layout: z.literal("section"),
  sectionNumber: z
    .string()
    .trim()
    .regex(/^\d{2}$/, 'sectionNumber must be two digits, e.g. "02"'),
  lead: z.string().trim().min(1).max(TEXT_BUDGETS.sectionLeadMax),
});

export const HeroPointSchema = z.object({
  heading: z.string().trim().min(1).max(TEXT_BUDGETS.heroPointHeadingMax),
  detail: z.string().trim().min(1).max(TEXT_BUDGETS.heroPointDetailMax),
});

export const HeroMetricItemSchema = z.object({
  value: z.string().trim().min(1).max(16),
  label: z.string().trim().min(1).max(24),
  context: z.string().trim().min(1).max(40).optional(),
});

export const HeroMetricSlideSchema = z.object({
  ...SlideBaseFields,
  layout: z.literal("hero-metric"),
  subtitle: z.string().trim().min(1).max(56).optional(),
  points: z.array(HeroPointSchema).min(TEXT_BUDGETS.heroPointsMin).max(TEXT_BUDGETS.heroPointsMax),
  metrics: z
    .array(HeroMetricItemSchema)
    .min(TEXT_BUDGETS.heroMetricsMin)
    .max(TEXT_BUDGETS.heroMetricsMax),
});

export const BentoCardSchema = z.object({
  tag: z.string().trim().min(1).max(TEXT_BUDGETS.bentoCardTagMax).optional(),
  title: z.string().trim().min(1).max(TEXT_BUDGETS.bentoCardTitleMax),
  body: z.string().trim().min(1).max(TEXT_BUDGETS.bentoCardBodyMax),
});

export const BentoCardsSlideSchema = z.object({
  ...SlideBaseFields,
  layout: z.literal("bento-cards"),
  subtitle: z.string().trim().min(1).max(56).optional(),
  cards: z.array(BentoCardSchema).min(TEXT_BUDGETS.bentoCardsMin).max(TEXT_BUDGETS.bentoCardsMax),
});

const CodeSnippetSchema = z
  .string()
  .min(1)
  .superRefine((code, ctx) => {
    const normalized = code.replace(/\r\n/g, "\n").trimEnd();
    const lines = normalized.split("\n");
    if (lines.length > TEXT_BUDGETS.codeMaxLines) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `Code snippet must have at most ${TEXT_BUDGETS.codeMaxLines} lines (got ${lines.length})`,
      });
    }
    lines.forEach((line, idx) => {
      if (line.length > TEXT_BUDGETS.codeMaxLineChars) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `Code line ${idx + 1} exceeds ${TEXT_BUDGETS.codeMaxLineChars} characters (got ${line.length})`,
        });
      }
    });
  });

export const CodeDemoSlideSchema = z.object({
  ...SlideBaseFields,
  layout: z.literal("code-demo"),
  subtitle: z.string().trim().min(1).max(56).optional(),
  highlights: z
    .array(HeroPointSchema)
    .min(TEXT_BUDGETS.codeHighlightsMin)
    .max(TEXT_BUDGETS.codeHighlightsMax),
  code: z.object({
    language: z.string().trim().min(1).max(24),
    filename: z.string().trim().min(1).max(36).optional(),
    snippet: CodeSnippetSchema,
  }),
});

export const DiagramFlowNodeSchema = z.object({
  label: z.string().trim().min(1).max(18),
  sublabel: z.string().trim().min(1).max(28).optional(),
});

export const DiagramFocusSlideSchema = z.object({
  ...SlideBaseFields,
  layout: z.literal("diagram-focus"),
  subtitle: z.string().trim().min(1).max(56).optional(),
  diagram: z
    .object({
      imageUrl: z.string().url().optional(),
      imageAlt: z.string().trim().min(1).max(40).optional(),
      flowNodes: z
        .array(DiagramFlowNodeSchema)
        .min(TEXT_BUDGETS.diagramFlowNodesMin)
        .max(TEXT_BUDGETS.diagramFlowNodesMax)
        .optional(),
    })
    .refine((d) => Boolean(d.imageUrl || (d.flowNodes && d.flowNodes.length >= 3)), {
      message: "diagram must provide either imageUrl or 3-5 flowNodes",
    }),
  takeaways: z
    .array(z.string().trim().min(1).max(TEXT_BUDGETS.diagramTakeawayMax))
    .min(TEXT_BUDGETS.diagramTakeawaysMin)
    .max(TEXT_BUDGETS.diagramTakeawaysMax),
});

export const CompareColumnSchema = z.object({
  heading: z.string().trim().min(1).max(22),
  tone: z.enum(["negative", "neutral", "positive"]),
  items: z
    .array(z.string().trim().min(1).max(TEXT_BUDGETS.compareItemMax))
    .min(TEXT_BUDGETS.compareItemsMin)
    .max(TEXT_BUDGETS.compareItemsMax),
});

export const CompareSplitSlideSchema = z.object({
  ...SlideBaseFields,
  layout: z.literal("compare-split"),
  subtitle: z.string().trim().min(1).max(56).optional(),
  left: CompareColumnSchema,
  right: CompareColumnSchema,
});

export const TakeawayCtaSlideSchema = z.object({
  ...SlideBaseFields,
  layout: z.literal("takeaway-cta"),
  conclusions: z
    .array(z.string().trim().min(1).max(TEXT_BUDGETS.ctaConclusionMax))
    .min(TEXT_BUDGETS.ctaConclusionsMin)
    .max(TEXT_BUDGETS.ctaConclusionsMax),
  repoCard: z.object({
    fullName: z.string().trim().min(1).max(60),
    url: z.string().url(),
    summary: z.string().trim().min(1).max(76),
    command: z.string().trim().min(1).max(60).optional(),
  }),
  useCaseTags: z
    .array(z.string().trim().min(1).max(TEXT_BUDGETS.ctaUseCaseMax))
    .min(TEXT_BUDGETS.ctaUseCasesMin)
    .max(TEXT_BUDGETS.ctaUseCasesMax),
});

export const DeckSlideSchema = z.discriminatedUnion("layout", [
  CoverSlideSchema,
  SectionSlideSchema,
  HeroMetricSlideSchema,
  BentoCardsSlideSchema,
  CodeDemoSlideSchema,
  DiagramFocusSlideSchema,
  CompareSplitSlideSchema,
  TakeawayCtaSlideSchema,
]);

export const DeckMetaSchema = z.object({
  title: z.string().trim().min(1).max(40),
  subtitle: z.string().trim().min(1).max(80),
  language: z.enum(["zh", "en"]),
  author: z.string().trim().min(1).max(TEXT_BUDGETS.authorMax).optional(),
  date: z.string().trim().min(1).max(TEXT_BUDGETS.dateMax).optional(),
  repoUrl: z.string().url(),
  repoFullName: z.string().trim().min(1).max(80),
  theme: z.literal("scifi").default("scifi"),
});

export const DeckIRSchema = z.object({
  schemaVersion: z.literal("1.0").default("1.0"),
  kind: z.literal("deck").default("deck"),
  meta: DeckMetaSchema,
  slides: z.array(DeckSlideSchema).min(1).max(24),
});

export type CoverSlide = z.infer<typeof CoverSlideSchema>;
export type SectionSlide = z.infer<typeof SectionSlideSchema>;
export type HeroMetricSlide = z.infer<typeof HeroMetricSlideSchema>;
export type BentoCardsSlide = z.infer<typeof BentoCardsSlideSchema>;
export type CodeDemoSlide = z.infer<typeof CodeDemoSlideSchema>;
export type DiagramFocusSlide = z.infer<typeof DiagramFocusSlideSchema>;
export type CompareSplitSlide = z.infer<typeof CompareSplitSlideSchema>;
export type TakeawayCtaSlide = z.infer<typeof TakeawayCtaSlideSchema>;
export type DeckSlide = z.infer<typeof DeckSlideSchema>;
export type DeckMeta = z.infer<typeof DeckMetaSchema>;
export type DeckIR = z.infer<typeof DeckIRSchema>;
