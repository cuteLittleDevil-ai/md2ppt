export const SCIFI_CANVAS = {
  width: 13.333,
  height: 7.5,
  marginX: 0.6,
  marginY: 0.5,
  contentWidth: 12.133,
  contentTop: 1.92,
  contentBottom: 6.72,
  footerY: 6.96,
} as const;

export const SCIFI_COLORS = {
  bg: "070B14",
  surface: "0F172A",
  surfaceElevated: "131F38",
  terminalBg: "0A0F1D",
  border: "1E293B",
  borderCyan: "164E63",
  gridLine: "111C33",

  cyan: "00F0FF",
  cyanSoft: "38BDF8",
  purple: "7C3AED",
  purpleSoft: "A78BFA",

  textPrimary: "F8FAFC",
  textBody: "CBD5E1",
  textSecondary: "94A3B8",
  textMuted: "64748B",

  success: "10B981",
  warning: "F59E0B",
  danger: "F43F5E",
} as const;

export function getSciFiFonts(language: "zh" | "en") {
  return {
    heading: language === "en" ? "Inter" : "PingFang SC",
    body: language === "en" ? "Inter" : "PingFang SC",
    mono: "JetBrains Mono",
  } as const;
}

export type SciFiFonts = ReturnType<typeof getSciFiFonts>;
