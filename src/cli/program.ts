import { existsSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { Command, InvalidArgumentError } from "commander";
import {
  type LLMClient,
  OpenAICompatibleClient,
  composeDeck,
  generateOutline,
} from "../agents/index.js";
import { type IngestOptions, ingestSources } from "../ingest/index.js";
import { type RenderOptions, renderDeckToFile } from "../render/index.js";
import { type SourceContext, detectAndParseDocument } from "../schema/index.js";

export const CLI_VERSION = "0.1.0";
export const DEFAULT_OUTPUT_BASE_DIR = ".tmp";

export interface CliDependencies {
  createLLMClient?: () => LLMClient;
  ingest?: (options: IngestOptions) => Promise<SourceContext>;
  renderOptions?: RenderOptions;
  baseOutputDir?: string;
  now?: () => Date;
  log?: (message: string) => void;
  warn?: (message: string) => void;
}

export function formatRunTimestamp(date: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  const y = date.getFullYear();
  const m = pad(date.getMonth() + 1);
  const d = pad(date.getDate());
  const hh = pad(date.getHours());
  const mm = pad(date.getMinutes());
  const ss = pad(date.getSeconds());
  return `${y}${m}${d}-${hh}${mm}${ss}`;
}

export function resolveRunOutputDir(options?: {
  baseDir?: string;
  version?: string;
  now?: Date;
}): string {
  const baseDir = path.resolve(options?.baseDir ?? DEFAULT_OUTPUT_BASE_DIR);
  const version = options?.version ?? CLI_VERSION;
  const now = options?.now ?? new Date();
  const baseName = `v${version}-${formatRunTimestamp(now)}`;

  let candidate = path.join(baseDir, baseName);
  if (!existsSync(candidate)) {
    return candidate;
  }

  const ms = String(now.getMilliseconds()).padStart(3, "0");
  candidate = path.join(baseDir, `${baseName}-${ms}`);
  let suffix = 2;
  while (existsSync(candidate)) {
    candidate = path.join(baseDir, `${baseName}-${ms}-${suffix}`);
    suffix += 1;
  }
  return candidate;
}

function sanitizeFileSlug(name: string, fallback = "deck"): string {
  const slug = name
    .trim()
    .replace(/[^A-Za-z0-9._-]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return slug || fallback;
}

function parseSlidesCount(value: string): number {
  const num = Number.parseInt(value, 10);
  if (!Number.isInteger(num) || num < 3 || num > 20) {
    throw new InvalidArgumentError("--slides must be an integer between 3 and 20.");
  }
  return num;
}

function parseLanguage(value: string): "zh" | "en" {
  if (value === "zh" || value === "en") return value;
  throw new InvalidArgumentError('--lang must be either "zh" or "en".');
}

async function writeJsonFile(filePath: string, data: unknown): Promise<string> {
  const resolved = path.resolve(filePath);
  await mkdir(path.dirname(resolved), { recursive: true });
  await writeFile(resolved, `${JSON.stringify(data, null, 2)}\n`, "utf-8");
  return resolved;
}

export function createProgram(deps?: CliDependencies): Command {
  const log = deps?.log ?? ((msg: string) => console.log(msg));
  const warn = deps?.warn ?? ((msg: string) => console.warn(msg));
  const ingest = deps?.ingest ?? ingestSources;
  const createLLMClient = deps?.createLLMClient ?? (() => new OpenAICompatibleClient());
  const baseOutputDir = deps?.baseOutputDir ?? DEFAULT_OUTPUT_BASE_DIR;
  const getNow = deps?.now ?? (() => new Date());
  const renderOptions: RenderOptions = {
    ...deps?.renderOptions,
    onWarning: deps?.renderOptions?.onWarning ?? warn,
  };

  const nextRunDir = () =>
    resolveRunOutputDir({
      baseDir: baseOutputDir,
      version: CLI_VERSION,
      now: getNow(),
    });

  const program = new Command();

  program
    .name("md2ppt")
    .description(
      "Fuse your Markdown presentation outline with a GitHub repository into a sci-fi native .pptx deck.",
    )
    .version(CLI_VERSION, "-v, --version", "Output the current version");

  // Subcommand 1: generate
  program
    .command("generate")
    .description(
      "End-to-end: ingest notes + repo, generate outline, compose slides, and render .pptx",
    )
    .requiredOption("--notes <path>", "Path to your local Markdown presentation outline")
    .requiredOption("--repo <url>", "GitHub repository URL or owner/repo shorthand")
    .option(
      "-o, --output <file.pptx>",
      "Output PPTX file path (default: .tmp/v<version>-<timestamp>/<repo>.pptx)",
    )
    .option("--readme <path>", "Optional local README.md path to override remote GitHub fetch")
    .option("--slides <n>", "Target slide count (3-20, default 8-12)", parseSlidesCount)
    .option("--lang <zh|en>", "Output language override (default follows notes)", parseLanguage)
    .option("--author <name>", "Presenter name override for the cover slide")
    .option(
      "--keep-ir",
      "Save intermediate outline.json and deck.json beside the output file",
      false,
    )
    .action(async (opts) => {
      // Fail fast on missing OPENAI_API_KEY before spending GitHub API calls
      const llm = createLLMClient();

      log("[1/4] Ingest  :: Reading local Markdown outline & fetching GitHub repository...");
      const context = await ingest({
        notesPath: opts.notes,
        repoUrl: opts.repo,
        readmePath: opts.readme,
        allowOfflineMetaFallback: Boolean(opts.readme),
        onWarning: warn,
      });
      log(
        `       Loaded ${context.userNotes.sections.length} outline section(s) + ${context.repoMeta.fullName} (★ ${context.repoMeta.stars}, README source: ${context.readme.source})`,
      );

      log("[2/4] Outline :: Fusing personal narrative with repository facts...");
      const { outline, attempts: outlineAttempts } = await generateOutline(llm, context, {
        targetSlides: opts.slides,
        language: opts.lang,
        author: opts.author,
        onRetry: (attempt) => warn(`       Outline validation retry ${attempt}/2...`),
      });
      log(`       Planned ${outline.slides.length} slides in ${outlineAttempts} attempt(s).`);

      log("[3/4] Compose :: Expanding outline into layout-compliant DeckIR & speaker notes...");
      const { deck, attempts: composeAttempts } = await composeDeck(llm, outline, context, {
        onRetry: (attempt) => warn(`       Composer validation retry ${attempt}/2...`),
      });
      log(`       Composed ${deck.slides.length} slides in ${composeAttempts} attempt(s).`);

      const resolvedOutput = opts.output
        ? path.resolve(opts.output)
        : path.join(nextRunDir(), `${sanitizeFileSlug(context.repoMeta.repo)}.pptx`);

      if (opts.keepIr) {
        const outDir = path.dirname(resolvedOutput);
        const outlineFile = await writeJsonFile(path.join(outDir, "outline.json"), outline);
        const deckFile = await writeJsonFile(path.join(outDir, "deck.json"), deck);
        log(`       Saved IR files: ${outlineFile}, ${deckFile}`);
      }

      log("[4/4] Render  :: Rendering sci-fi native .pptx...");
      const rendered = await renderDeckToFile(deck, resolvedOutput, renderOptions);
      log(
        `Done! Generated ${rendered.slideCount} slides -> ${rendered.outputPath} (${(rendered.bytes / 1024).toFixed(1)} KB)`,
      );
    });

  // Subcommand 2: outline
  program
    .command("outline")
    .description("Stage 1+2 only: fuse notes + repo and save an editable outline.json")
    .requiredOption("--notes <path>", "Path to your local Markdown presentation outline")
    .requiredOption("--repo <url>", "GitHub repository URL or owner/repo shorthand")
    .option(
      "-o, --output <outline.json>",
      "Output Outline JSON file path (default: .tmp/v<version>-<timestamp>/outline.json)",
    )
    .option("--readme <path>", "Optional local README.md path to override remote GitHub fetch")
    .option("--slides <n>", "Target slide count (3-20, default 8-12)", parseSlidesCount)
    .option("--lang <zh|en>", "Output language override (default follows notes)", parseLanguage)
    .option("--author <name>", "Presenter name override for the cover slide")
    .action(async (opts) => {
      const llm = createLLMClient();

      log("[1/2] Ingest  :: Reading local Markdown outline & fetching GitHub repository...");
      const context = await ingest({
        notesPath: opts.notes,
        repoUrl: opts.repo,
        readmePath: opts.readme,
        allowOfflineMetaFallback: Boolean(opts.readme),
        onWarning: warn,
      });

      log("[2/2] Outline :: Fusing personal narrative with repository facts...");
      const { outline, attempts } = await generateOutline(llm, context, {
        targetSlides: opts.slides,
        language: opts.lang,
        author: opts.author,
        onRetry: (attempt) => warn(`       Outline validation retry ${attempt}/2...`),
      });

      const targetPath = opts.output
        ? path.resolve(opts.output)
        : path.join(nextRunDir(), "outline.json");
      const savedPath = await writeJsonFile(targetPath, outline);
      log(
        `Done! Saved ${outline.slides.length}-slide outline (${attempts} attempt(s)) -> ${savedPath}`,
      );
      log(`Next step: edit ${savedPath} if needed, then run: md2ppt render --input "${savedPath}"`);
    });

  // Subcommand 3: render
  program
    .command("render")
    .description("Render DeckIR JSON directly (offline) or compose Outline JSON into .pptx")
    .requiredOption("--input <file.json>", "Path to a DeckIR JSON or Outline JSON file")
    .option(
      "-o, --output <file.pptx>",
      "Output PPTX file path (default: .tmp/v<version>-<timestamp>/<name>.pptx)",
    )
    .option("--notes <path>", "Optional local Markdown notes (enriches Outline -> Compose)")
    .option("--repo <url>", "Optional GitHub repository URL (enriches Outline -> Compose)")
    .option("--readme <path>", "Optional local README.md path (used with --notes & --repo)")
    .option("--keep-ir", "When input is Outline, also save composed deck.json beside output", false)
    .action(async (opts) => {
      const inputPath = path.resolve(opts.input);
      let rawText: string;
      try {
        rawText = await readFile(inputPath, "utf-8");
      } catch (error) {
        const code = (error as NodeJS.ErrnoException).code;
        throw new Error(
          `Failed to read input JSON at "${inputPath}" (${code ?? "unknown error"}).`,
        );
      }

      let rawJson: unknown;
      try {
        rawJson = JSON.parse(rawText);
      } catch (error) {
        throw new Error(
          `Input file "${inputPath}" is not valid JSON: ${error instanceof Error ? error.message : String(error)}`,
        );
      }

      const parsed = detectAndParseDocument(rawJson);
      const defaultFileName =
        parsed.type === "deck"
          ? `${sanitizeFileSlug(parsed.data.meta.repoFullName.split("/").pop() ?? path.parse(inputPath).name)}.pptx`
          : `${sanitizeFileSlug(parsed.data.repoSummary.fullName.split("/").pop() ?? path.parse(inputPath).name)}.pptx`;
      const outputPath = opts.output
        ? path.resolve(opts.output)
        : path.join(nextRunDir(), defaultFileName);

      if (parsed.type === "deck") {
        log("[1/1] Render  :: Detected DeckIR JSON (offline mode) -- rendering sci-fi .pptx...");
        const rendered = await renderDeckToFile(parsed.data, outputPath, renderOptions);
        log(
          `Done! Generated ${rendered.slideCount} slides -> ${rendered.outputPath} (${(rendered.bytes / 1024).toFixed(1)} KB)`,
        );
        return;
      }

      // Input is Outline -> run Composer Agent then Render
      const llm = createLLMClient();
      let context: SourceContext | undefined;

      if (opts.notes && opts.repo) {
        log("[1/3] Ingest  :: Loading notes & repository context for Outline composition...");
        context = await ingest({
          notesPath: opts.notes,
          repoUrl: opts.repo,
          readmePath: opts.readme,
          allowOfflineMetaFallback: Boolean(opts.readme),
          onWarning: warn,
        });
      }

      const composeLabel = context ? "[2/3]" : "[1/2]";
      const renderLabel = context ? "[3/3]" : "[2/2]";

      log(`${composeLabel} Compose :: Detected Outline JSON -- expanding into DeckIR...`);
      const { deck, attempts } = await composeDeck(llm, parsed.data, context, {
        onRetry: (attempt) => warn(`       Composer validation retry ${attempt}/2...`),
      });
      log(`       Composed ${deck.slides.length} slides in ${attempts} attempt(s).`);

      if (opts.keepIr) {
        const deckFile = await writeJsonFile(
          path.join(path.dirname(outputPath), "deck.json"),
          deck,
        );
        log(`       Saved composed DeckIR: ${deckFile}`);
      }

      log(`${renderLabel} Render  :: Rendering sci-fi native .pptx...`);
      const rendered = await renderDeckToFile(deck, outputPath, renderOptions);
      log(
        `Done! Generated ${rendered.slideCount} slides -> ${rendered.outputPath} (${(rendered.bytes / 1024).toFixed(1)} KB)`,
      );
    });

  return program;
}
