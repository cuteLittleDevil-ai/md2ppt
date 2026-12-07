import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { type DeckIR, DeckIRSchema } from "../schema/index.js";
import {
  SCIFI_MASTER_NAME,
  getDeepSpaceBackgroundDataUri,
  getSciFiFonts,
  renderSciFiSlide,
} from "../theme/scifi/index.js";
import type { ImageFetcher } from "./image-fetcher.js";
import { type PptxPresentation, createPptxPresentation } from "./pptx-types.js";

export interface RenderOptions {
  fetchImage?: ImageFetcher;
  onWarning?: (message: string) => void;
}

export async function buildPresentation(
  deck: DeckIR,
  options?: RenderOptions,
): Promise<PptxPresentation> {
  const validated = DeckIRSchema.parse(deck);
  const pptx = createPptxPresentation();

  pptx.layout = "LAYOUT_WIDE";
  pptx.title = validated.meta.title;
  pptx.subject = validated.meta.subtitle;
  pptx.author = validated.meta.author ?? "md2ppt";
  pptx.company = "md2ppt";

  // Register one shared deep-space nebula slide master so the background PNG is embedded once
  pptx.defineSlideMaster({
    title: SCIFI_MASTER_NAME,
    background: { data: getDeepSpaceBackgroundDataUri() },
  });

  const fonts = getSciFiFonts(validated.meta.language);
  const totalSlides = validated.slides.length;
  let sectionOrdinal = 0;

  for (let i = 0; i < totalSlides; i += 1) {
    const slideData = validated.slides[i];
    if (!slideData) continue;

    let sectionNumber: string | undefined;
    if (slideData.layout === "section") {
      sectionOrdinal += 1;
      sectionNumber = String(sectionOrdinal).padStart(2, "0");
    }

    await renderSciFiSlide(pptx, slideData, {
      meta: validated.meta,
      fonts,
      slideIndex: i,
      totalSlides,
      sectionNumber,
      fetchImage: options?.fetchImage,
      onWarning: options?.onWarning,
    });
  }

  return pptx;
}

export async function renderDeckToBuffer(deck: DeckIR, options?: RenderOptions): Promise<Buffer> {
  const pptx = await buildPresentation(deck, options);
  const output = await pptx.write({ outputType: "nodebuffer" });
  if (Buffer.isBuffer(output)) {
    return output;
  }
  if (output instanceof Uint8Array) {
    return Buffer.from(output);
  }
  if (output instanceof ArrayBuffer) {
    return Buffer.from(output);
  }
  throw new Error("Unexpected PptxGenJS buffer output type");
}

export async function renderDeckToFile(
  deck: DeckIR,
  outputPath: string,
  options?: RenderOptions,
): Promise<{ outputPath: string; slideCount: number; bytes: number }> {
  const resolvedPath = path.resolve(outputPath);
  const buffer = await renderDeckToBuffer(deck, options);
  await mkdir(path.dirname(resolvedPath), { recursive: true });
  await writeFile(resolvedPath, buffer);
  return {
    outputPath: resolvedPath,
    slideCount: deck.slides.length,
    bytes: buffer.byteLength,
  };
}
