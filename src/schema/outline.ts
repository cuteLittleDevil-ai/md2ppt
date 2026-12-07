import { z } from "zod";
import { LAYOUT_TYPES, TEXT_BUDGETS, hasMechanicalPrefix } from "./budgets.js";

export const LayoutTypeSchema = z.enum(LAYOUT_TYPES);

export const RepoSummarySchema = z.object({
  fullName: z.string().trim().min(1).max(80),
  url: z.string().url(),
  stars: z.number().int().nonnegative(),
  forks: z.number().int().nonnegative(),
  language: z.string().trim().max(32).nullable(),
  license: z.string().trim().max(32).nullable(),
  description: z.string().trim().max(240).default(""),
  topics: z.array(z.string().trim().min(1).max(32)).max(12).default([]),
});

export const OutlineSlideSchema = z.object({
  index: z.number().int().min(1),
  role: z.string().trim().min(1).max(32),
  layout: LayoutTypeSchema,
  sectionLabel: z
    .string()
    .trim()
    .min(1)
    .max(TEXT_BUDGETS.sectionLabelMax)
    .refine((val) => !hasMechanicalPrefix(val), {
      message: 'sectionLabel must not use mechanical prefixes like "SYS //", "01 //", or "01"',
    })
    .optional(),
  title: z.string().trim().min(1).max(TEXT_BUDGETS.titleMax),
  keyPoints: z
    .array(z.string().trim().min(1).max(TEXT_BUDGETS.outlineKeyPointMax))
    .min(TEXT_BUDGETS.outlineKeyPointsMin)
    .max(TEXT_BUDGETS.outlineKeyPointsMax),
  sourceRefs: z.array(z.string().trim().min(1).max(120)).min(1).max(8),
});

export const OutlineSchema = z
  .object({
    schemaVersion: z.literal("1.0").default("1.0"),
    kind: z.literal("outline").default("outline"),
    title: z.string().trim().min(1).max(TEXT_BUDGETS.titleMax),
    subtitle: z.string().trim().min(1).max(TEXT_BUDGETS.subtitleMax),
    language: z.enum(["zh", "en"]),
    author: z.string().trim().min(1).max(TEXT_BUDGETS.authorMax).optional(),
    date: z.string().trim().min(1).max(TEXT_BUDGETS.dateMax).optional(),
    repoSummary: RepoSummarySchema,
    slides: z
      .array(OutlineSlideSchema)
      .min(TEXT_BUDGETS.outlineSlidesMin)
      .max(TEXT_BUDGETS.outlineSlidesMax),
  })
  .superRefine((data, ctx) => {
    const first = data.slides[0];
    if (first && first.layout !== "cover") {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["slides", 0, "layout"],
        message: 'First slide must use the "cover" layout',
      });
    }

    const lastIdx = data.slides.length - 1;
    const last = data.slides[lastIdx];
    if (last && last.layout !== "takeaway-cta") {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["slides", lastIdx, "layout"],
        message: 'Last slide must use the "takeaway-cta" layout',
      });
    }

    const sectionIndices: number[] = [];
    data.slides.forEach((slide, idx) => {
      if (slide.layout === "section") {
        sectionIndices.push(idx);
        const prev = data.slides[idx - 1];
        if (prev && prev.layout === "section") {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ["slides", idx, "layout"],
            message:
              'Cannot place two "section" divider slides back-to-back without content slides between them',
          });
        }
        if (idx === lastIdx - 1) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ["slides", idx, "layout"],
            message:
              'A "section" divider slide must be followed by at least one content slide before "takeaway-cta"',
          });
        }
      }
    });

    if (data.slides.length >= 8 && sectionIndices.length < 2) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["slides"],
        message: `Decks with ${data.slides.length} slides must include at least 2 "section" chapter divider slides (01, 02, ...) for clear chapter pacing (got ${sectionIndices.length})`,
      });
    }
  });

export type RepoSummary = z.infer<typeof RepoSummarySchema>;
export type OutlineSlide = z.infer<typeof OutlineSlideSchema>;
export type Outline = z.infer<typeof OutlineSchema>;
