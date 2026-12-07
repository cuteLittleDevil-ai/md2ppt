import { z } from "zod";
import {
  TEXT_BUDGETS,
  hasManualListPrefix,
  hasMechanicalPrefix,
  hasTrailingPeriod,
  visualLength,
} from "./budgets.js";

function visualString(opts: {
  maxChars: number;
  maxVisual: number;
  minChars?: number;
  forbidTrailingPeriod?: boolean;
  forbidListPrefix?: boolean;
  forbidMechanicalPrefix?: boolean;
  label: string;
}) {
  return z
    .string()
    .trim()
    .min(opts.minChars ?? 1)
    .max(opts.maxChars)
    .superRefine((val, ctx) => {
      const vLen = visualLength(val);
      if (vLen > opts.maxVisual) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `${opts.label} exceeds visual width budget (${vLen} > ${opts.maxVisual} CJK-equivalent chars); tighten text to avoid wrapping/overflow`,
        });
      }
      if (opts.forbidTrailingPeriod && hasTrailingPeriod(val)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `${opts.label} must not end with a trailing period ("。" or ".")`,
        });
      }
      if (opts.forbidListPrefix && hasManualListPrefix(val)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `${opts.label} must not include manual bullet or numbering prefixes (the renderer adds markers automatically)`,
        });
      }
      if (opts.forbidMechanicalPrefix && hasMechanicalPrefix(val)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `${opts.label} must not use mechanical prefixes like "SYS //", "01 //", or leading zero numbers ("01", "02")`,
        });
      }
    });
}

const CleanSectionLabel = visualString({
  maxChars: TEXT_BUDGETS.sectionLabelMax,
  maxVisual: 18,
  forbidTrailingPeriod: true,
  forbidMechanicalPrefix: true,
  label: "sectionLabel",
});

const SlideCommonFields = {
  id: z.string().trim().min(1).max(32),
  sectionLabel: CleanSectionLabel.optional(),
  speakerNotes: z
    .string()
    .trim()
    .min(TEXT_BUDGETS.speakerNotesMin)
    .max(TEXT_BUDGETS.speakerNotesMax),
};

const StandardSlideTitle = visualString({
  maxChars: TEXT_BUDGETS.titleMax,
  maxVisual: TEXT_BUDGETS.slideTitleVisualMax,
  forbidTrailingPeriod: true,
  forbidMechanicalPrefix: true,
  label: "Slide title",
});

const StandardSubtitle = visualString({
  maxChars: 56,
  maxVisual: TEXT_BUDGETS.subtitleVisualMax,
  label: "Slide subtitle",
});

const SlideCallout = visualString({
  maxChars: TEXT_BUDGETS.calloutMax,
  maxVisual: TEXT_BUDGETS.calloutVisualMax,
  forbidListPrefix: true,
  forbidMechanicalPrefix: true,
  label: "Bottom callout",
});

export const CoverMetricPillSchema = z.object({
  label: z.string().trim().min(1).max(16),
  value: visualString({
    maxChars: 20,
    maxVisual: TEXT_BUDGETS.coverMetricValueVisualMax,
    label: "Cover metric value",
  }),
});

export const CoverSlideSchema = z.object({
  ...SlideCommonFields,
  layout: z.literal("cover"),
  title: visualString({
    maxChars: TEXT_BUDGETS.titleMax,
    maxVisual: TEXT_BUDGETS.coverTitleVisualMax,
    forbidTrailingPeriod: true,
    label: "Cover title",
  }),
  subtitle: visualString({
    maxChars: TEXT_BUDGETS.subtitleMax,
    maxVisual: TEXT_BUDGETS.subtitleVisualMax,
    label: "Cover subtitle",
  }),
  metrics: z
    .array(CoverMetricPillSchema)
    .min(TEXT_BUDGETS.coverMetricsMin)
    .max(TEXT_BUDGETS.coverMetricsMax),
  author: z.string().trim().min(1).max(TEXT_BUDGETS.authorMax).optional(),
  date: z.string().trim().min(1).max(TEXT_BUDGETS.dateMax).optional(),
  tagline: visualString({
    maxChars: TEXT_BUDGETS.taglineMax,
    maxVisual: TEXT_BUDGETS.taglineVisualMax,
    forbidMechanicalPrefix: true,
    label: "Cover tagline",
  }).optional(),
});

export const SectionSlideSchema = z.object({
  ...SlideCommonFields,
  layout: z.literal("section"),
  title: StandardSlideTitle,
  sectionNumber: z
    .string()
    .trim()
    .regex(/^\d{2}$/, 'sectionNumber must be two digits, e.g. "01"')
    .optional(),
  lead: visualString({
    maxChars: TEXT_BUDGETS.sectionLeadMax,
    maxVisual: TEXT_BUDGETS.sectionLeadVisualMax,
    label: "Section lead",
  }),
});

export const HeroPointSchema = z.object({
  heading: visualString({
    maxChars: TEXT_BUDGETS.heroPointHeadingMax,
    maxVisual: TEXT_BUDGETS.heroPointHeadingVisualMax,
    forbidTrailingPeriod: true,
    forbidListPrefix: true,
    label: "Point heading",
  }),
  detail: visualString({
    maxChars: TEXT_BUDGETS.heroPointDetailMax,
    maxVisual: TEXT_BUDGETS.heroPointDetailVisualMax,
    forbidListPrefix: true,
    label: "Point detail",
  }),
});

export const CodeHighlightSchema = z.object({
  heading: visualString({
    maxChars: TEXT_BUDGETS.heroPointHeadingMax,
    maxVisual: TEXT_BUDGETS.codeHighlightHeadingVisualMax,
    forbidTrailingPeriod: true,
    forbidListPrefix: true,
    label: "Code highlight heading",
  }),
  detail: visualString({
    maxChars: TEXT_BUDGETS.heroPointDetailMax,
    maxVisual: TEXT_BUDGETS.codeHighlightDetailVisualMax,
    forbidListPrefix: true,
    label: "Code highlight detail",
  }),
});

export const HeroMetricItemSchema = z.object({
  value: visualString({
    maxChars: 16,
    maxVisual: TEXT_BUDGETS.heroMetricValueVisualMax,
    label: "Metric value",
  }),
  label: visualString({
    maxChars: 24,
    maxVisual: TEXT_BUDGETS.heroMetricLabelVisualMax,
    forbidTrailingPeriod: true,
    label: "Metric label",
  }),
  context: visualString({
    maxChars: 40,
    maxVisual: TEXT_BUDGETS.heroMetricContextVisualMax,
    label: "Metric context",
  }).optional(),
});

export const HeroMetricSlideSchema = z.object({
  ...SlideCommonFields,
  layout: z.literal("hero-metric"),
  title: StandardSlideTitle,
  subtitle: StandardSubtitle.optional(),
  points: z.array(HeroPointSchema).min(TEXT_BUDGETS.heroPointsMin).max(TEXT_BUDGETS.heroPointsMax),
  metrics: z
    .array(HeroMetricItemSchema)
    .min(TEXT_BUDGETS.heroMetricsMin)
    .max(TEXT_BUDGETS.heroMetricsMax),
  callout: SlideCallout.optional(),
});

export const BentoCardSchema = z.object({
  tag: visualString({
    maxChars: TEXT_BUDGETS.bentoCardTagMax,
    maxVisual: 12,
    forbidTrailingPeriod: true,
    forbidMechanicalPrefix: true,
    label: "Bento card tag",
  }).optional(),
  title: visualString({
    maxChars: TEXT_BUDGETS.bentoCardTitleMax,
    maxVisual: TEXT_BUDGETS.bentoCardTitleVisualMax,
    forbidTrailingPeriod: true,
    label: "Bento card title",
  }),
  body: visualString({
    maxChars: TEXT_BUDGETS.bentoCardBodyMax,
    maxVisual: TEXT_BUDGETS.bentoCardBodyVisualMax,
    forbidListPrefix: true,
    label: "Bento card body",
  }),
});

export const BentoCardsSlideSchema = z.object({
  ...SlideCommonFields,
  layout: z.literal("bento-cards"),
  title: StandardSlideTitle,
  subtitle: StandardSubtitle.optional(),
  cards: z.array(BentoCardSchema).min(TEXT_BUDGETS.bentoCardsMin).max(TEXT_BUDGETS.bentoCardsMax),
  callout: SlideCallout.optional(),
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
  ...SlideCommonFields,
  layout: z.literal("code-demo"),
  title: StandardSlideTitle,
  subtitle: StandardSubtitle.optional(),
  highlights: z
    .array(CodeHighlightSchema)
    .min(TEXT_BUDGETS.codeHighlightsMin)
    .max(TEXT_BUDGETS.codeHighlightsMax),
  code: z.object({
    language: z.string().trim().min(1).max(24),
    filename: z.string().trim().min(1).max(36).optional(),
    snippet: CodeSnippetSchema,
  }),
  callout: SlideCallout.optional(),
});

export const DiagramFlowNodeSchema = z.object({
  label: visualString({
    maxChars: 18,
    maxVisual: TEXT_BUDGETS.diagramNodeLabelVisualMax,
    forbidTrailingPeriod: true,
    label: "Diagram node label",
  }),
  sublabel: visualString({
    maxChars: 28,
    maxVisual: TEXT_BUDGETS.diagramNodeSublabelVisualMax,
    label: "Diagram node sublabel",
  }).optional(),
});

export const DiagramFocusSlideSchema = z.object({
  ...SlideCommonFields,
  layout: z.literal("diagram-focus"),
  title: StandardSlideTitle,
  subtitle: StandardSubtitle.optional(),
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
    .array(
      visualString({
        maxChars: TEXT_BUDGETS.diagramTakeawayMax,
        maxVisual: TEXT_BUDGETS.diagramTakeawayVisualMax,
        forbidListPrefix: true,
        label: "Diagram takeaway",
      }),
    )
    .min(TEXT_BUDGETS.diagramTakeawaysMin)
    .max(TEXT_BUDGETS.diagramTakeawaysMax),
  callout: SlideCallout.optional(),
});

export const CompareColumnSchema = z.object({
  heading: visualString({
    maxChars: 22,
    maxVisual: TEXT_BUDGETS.compareHeadingVisualMax,
    forbidTrailingPeriod: true,
    label: "Compare column heading",
  }),
  tone: z.enum(["negative", "neutral", "positive"]),
  items: z
    .array(
      visualString({
        maxChars: TEXT_BUDGETS.compareItemMax,
        maxVisual: TEXT_BUDGETS.compareItemVisualMax,
        forbidListPrefix: true,
        label: "Compare item",
      }),
    )
    .min(TEXT_BUDGETS.compareItemsMin)
    .max(TEXT_BUDGETS.compareItemsMax),
});

export const CompareSplitSlideSchema = z.object({
  ...SlideCommonFields,
  layout: z.literal("compare-split"),
  title: StandardSlideTitle,
  subtitle: StandardSubtitle.optional(),
  left: CompareColumnSchema,
  right: CompareColumnSchema,
  callout: SlideCallout.optional(),
});

export const TakeawayCtaSlideSchema = z.object({
  ...SlideCommonFields,
  layout: z.literal("takeaway-cta"),
  title: StandardSlideTitle,
  conclusions: z
    .array(
      visualString({
        maxChars: TEXT_BUDGETS.ctaConclusionMax,
        maxVisual: TEXT_BUDGETS.ctaConclusionVisualMax,
        forbidListPrefix: true,
        label: "CTA conclusion",
      }),
    )
    .min(TEXT_BUDGETS.ctaConclusionsMin)
    .max(TEXT_BUDGETS.ctaConclusionsMax),
  repoCard: z.object({
    fullName: z.string().trim().min(1).max(60),
    url: z.string().url(),
    summary: z.string().trim().min(1).max(76),
    command: z.string().trim().min(1).max(60).optional(),
  }),
  useCaseTags: z
    .array(
      visualString({
        maxChars: TEXT_BUDGETS.ctaUseCaseMax,
        maxVisual: TEXT_BUDGETS.ctaUseCaseVisualMax,
        forbidTrailingPeriod: true,
        label: "Use-case tag",
      }),
    )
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

function estimateSlideBodyVisualLoad(slide: z.infer<typeof DeckSlideSchema>): number {
  switch (slide.layout) {
    case "cover":
      return (
        visualLength(slide.subtitle) +
        slide.metrics.reduce((sum, m) => sum + visualLength(m.label) + visualLength(m.value), 0)
      );
    case "section":
      return visualLength(slide.lead);
    case "hero-metric":
      return (
        slide.points.reduce((sum, p) => sum + visualLength(p.heading) + visualLength(p.detail), 0) +
        slide.metrics.reduce(
          (sum, m) =>
            sum +
            visualLength(m.value) +
            visualLength(m.label) +
            (m.context ? visualLength(m.context) : 0),
          0,
        )
      );
    case "bento-cards":
      return slide.cards.reduce((sum, c) => sum + visualLength(c.title) + visualLength(c.body), 0);
    case "code-demo":
      return slide.highlights.reduce(
        (sum, h) => sum + visualLength(h.heading) + visualLength(h.detail),
        0,
      );
    case "diagram-focus":
      return (
        slide.takeaways.reduce((sum, t) => sum + visualLength(t), 0) +
        (slide.diagram.flowNodes ?? []).reduce(
          (sum, n) => sum + visualLength(n.label) + (n.sublabel ? visualLength(n.sublabel) : 0),
          0,
        )
      );
    case "compare-split":
      return (
        slide.left.items.reduce((sum, i) => sum + visualLength(i), 0) +
        slide.right.items.reduce((sum, i) => sum + visualLength(i), 0)
      );
    case "takeaway-cta":
      return (
        slide.conclusions.reduce((sum, c) => sum + visualLength(c), 0) +
        visualLength(slide.repoCard.summary) +
        slide.useCaseTags.reduce((sum, t) => sum + visualLength(t), 0)
      );
  }
}

export const DeckIRSchema = z
  .object({
    schemaVersion: z.literal("1.0").default("1.0"),
    kind: z.literal("deck").default("deck"),
    meta: DeckMetaSchema,
    slides: z.array(DeckSlideSchema).min(1).max(24),
  })
  .superRefine((deck, ctx) => {
    deck.slides.forEach((slide, idx) => {
      if (slide.layout === "compare-split") {
        const diff = Math.abs(slide.left.items.length - slide.right.items.length);
        if (diff > 1) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ["slides", idx, "right", "items"],
            message: `Compare columns must stay visually balanced (left has ${slide.left.items.length} items, right has ${slide.right.items.length}; max diff is 1)`,
          });
        }
      }

      const bodyLoad = estimateSlideBodyVisualLoad(slide);
      if (bodyLoad > TEXT_BUDGETS.slideTotalBodyVisualMax) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["slides", idx],
          message: `Slide "${slide.id}" (${slide.layout}) exceeds per-slide total visual text density (${Math.round(bodyLoad)} > ${TEXT_BUDGETS.slideTotalBodyVisualMax}); condense copy or split into two slides`,
        });
      }
    });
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
