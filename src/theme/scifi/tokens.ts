export const SCIFI_MASTER_NAME = "SCIFI_DEEP_SPACE";

export const SCIFI_CANVAS = {
  width: 13.333,
  height: 7.5,
  marginX: 0.72,
  marginY: 0.56,
  contentWidth: 11.893,
  contentTop: 2.02,
  contentBottom: 6.48,
  calloutY: 6.18,
  footerY: 6.96,
} as const;

/**
 * Deep-Space Minimalist Keynote Palette:
 * Single mint-cyan accent (#2DF0C8), airy transparent hairlines, low-contrast teal numerals.
 */
export const SCIFI_COLORS = {
  bg: "080B18",
  surface: "0E1426",
  surfaceElevated: "121B30",
  terminalBg: "090F1E",

  // Hairline rules & subtle borders
  border: "27344D",
  borderSubtle: "222D44",
  borderMint: "2DF0C8",
  ruleLine: "26324A",

  // Single primary accent + muted dark teal for low-contrast 01/02 chapter numerals
  mint: "2DF0C8",
  mintSoft: "5EEAD4",
  chapterNumeral: "1A3D47",

  // Text hierarchy
  textPrimary: "F8FAFC",
  textBody: "B8C4D4",
  textSecondary: "8D9BB3",
  textMuted: "4E5D75",
} as const;

export function getSciFiFonts(language: "zh" | "en") {
  return {
    heading: language === "en" ? "Inter" : "PingFang SC",
    body: language === "en" ? "Inter" : "PingFang SC",
    mono: "JetBrains Mono",
  } as const;
}

export type SciFiFonts = ReturnType<typeof getSciFiFonts>;
