import { z } from "zod";

export const MarkdownSectionSchema = z.object({
  heading: z.string().trim().min(1),
  level: z.number().int().min(1).max(6),
  content: z.string(),
});

export const UserNotesFrontmatterSchema = z.object({
  title: z.string().trim().min(1).optional(),
  author: z.string().trim().min(1).optional(),
  date: z.string().trim().min(1).optional(),
  language: z.enum(["zh", "en"]).optional(),
});

export const UserNotesSchema = z.object({
  filePath: z.string().min(1),
  rawMarkdown: z.string().min(1),
  bodyMarkdown: z.string().min(1),
  frontmatter: UserNotesFrontmatterSchema,
  sections: z.array(MarkdownSectionSchema),
  detectedLanguage: z.enum(["zh", "en"]),
});

export const RepoMetaSchema = z.object({
  owner: z.string().trim().min(1),
  repo: z.string().trim().min(1),
  fullName: z.string().trim().min(1),
  description: z.string().default(""),
  stars: z.number().int().nonnegative(),
  forks: z.number().int().nonnegative(),
  language: z.string().nullable(),
  license: z.string().nullable(),
  topics: z.array(z.string()),
  defaultBranch: z.string().trim().min(1),
  htmlUrl: z.string().url(),
});

export const CodeBlockRefSchema = z.object({
  language: z.string().trim().default("text"),
  code: z.string().min(1),
  section: z.string().default("Overview"),
});

export const ImageRefSchema = z.object({
  alt: z.string().default(""),
  url: z.string().url(),
  originalUrl: z.string().min(1),
});

export const CleanedReadmeSchema = z.object({
  source: z.enum(["github", "local"]),
  cleanedMarkdown: z.string(),
  sections: z.array(MarkdownSectionSchema),
  codeBlocks: z.array(CodeBlockRefSchema),
  images: z.array(ImageRefSchema),
});

export const SourceContextSchema = z.object({
  userNotes: UserNotesSchema,
  repoMeta: RepoMetaSchema,
  readme: CleanedReadmeSchema,
});

export type MarkdownSection = z.infer<typeof MarkdownSectionSchema>;
export type UserNotesFrontmatter = z.infer<typeof UserNotesFrontmatterSchema>;
export type UserNotes = z.infer<typeof UserNotesSchema>;
export type RepoMeta = z.infer<typeof RepoMetaSchema>;
export type CodeBlockRef = z.infer<typeof CodeBlockRefSchema>;
export type ImageRef = z.infer<typeof ImageRefSchema>;
export type CleanedReadme = z.infer<typeof CleanedReadmeSchema>;
export type SourceContext = z.infer<typeof SourceContextSchema>;
