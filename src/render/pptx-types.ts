import PptxGenJSImport from "pptxgenjs";

export type PptxPresentation = PptxGenJSImport.default;
export type PptxSlide = PptxGenJSImport.default.Slide;
export type PptxTextProps = PptxGenJSImport.default.TextProps;

export function createPptxPresentation(): PptxPresentation {
  const mod = PptxGenJSImport as unknown as
    | (new () => PptxPresentation)
    | { default: new () => PptxPresentation };
  const Ctor = typeof mod === "function" ? mod : mod.default;
  return new Ctor();
}
