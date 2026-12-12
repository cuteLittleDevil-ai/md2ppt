#!/usr/bin/env bash
set -euo pipefail

# 将 .pptx 转换为竖向高清长图（macOS 本机零第三方依赖：Keynote 导出矢量 PDF + Swift PDFKit/CoreGraphics 高清渲染拼接）
# 用法：
#   scripts/pptx-to-long-image.sh <input.pptx> [output.png|.jpg] [--gap 28] [--padding 32] [--width 1600] [--bg "#090D16"] [--keep-pdf]

usage() {
  cat <<'EOF'
用法:
  scripts/pptx-to-long-image.sh <input.pptx> [output.png|.jpg] [选项]

选项:
  --gap <px>       相邻幻灯片之间的垂直间距（默认: 28）
  --padding <px>   长图四周外边距（默认: 32）
  --width <px>     单页渲染像素宽度（默认: 1600）
  --bg <#RRGGBB>   长图背景色（默认: #090D16）
  --keep-pdf       同时保留中间导出的 PDF 文件
  -h, --help       显示帮助信息
EOF
}

if [[ "${1:-}" == "-h" || "${1:-}" == "--help" || $# -lt 1 ]]; then
  usage
  exit $([[ $# -lt 1 ]] && echo 1 || echo 0)
fi

if [[ "$(uname -s)" != "Darwin" ]]; then
  echo "错误：此脚本依赖 macOS Keynote 与 PDFKit/CoreGraphics，仅支持 macOS。" >&2
  exit 1
fi

if [[ ! -d "/Applications/Keynote.app" ]]; then
  echo "错误：未找到 /Applications/Keynote.app，请先从 App Store 安装 Keynote。" >&2
  exit 1
fi

if ! command -v swift >/dev/null 2>&1; then
  echo "错误：未找到 swift，请先安装 Xcode Command Line Tools（xcode-select --install）。" >&2
  exit 1
fi

INPUT_PATH=""
OUTPUT_PATH=""
GAP=28
PADDING=32
TARGET_WIDTH=1600
BG_HEX="#090D16"
KEEP_PDF=0

while [[ $# -gt 0 ]]; do
  case "$1" in
    --gap)
      GAP="${2:?--gap 需要像素值}"
      shift 2
      ;;
    --padding)
      PADDING="${2:?--padding 需要像素值}"
      shift 2
      ;;
    --width)
      TARGET_WIDTH="${2:?--width 需要像素值}"
      shift 2
      ;;
    --bg)
      BG_HEX="${2:?--bg 需要十六进制颜色}"
      shift 2
      ;;
    --keep-pdf)
      KEEP_PDF=1
      shift
      ;;
    -h|--help)
      usage
      exit 0
      ;;
    -*)
      echo "错误：未知参数 $1" >&2
      usage >&2
      exit 1
      ;;
    *)
      if [[ -z "$INPUT_PATH" ]]; then
        INPUT_PATH="$1"
      elif [[ -z "$OUTPUT_PATH" ]]; then
        OUTPUT_PATH="$1"
      else
        echo "错误：多余的位置参数 $1" >&2
        exit 1
      fi
      shift
      ;;
  esac
done

if [[ ! -f "$INPUT_PATH" ]]; then
  echo "错误：找不到输入文件 \"$INPUT_PATH\"" >&2
  exit 1
fi

INPUT_ABS="$(cd "$(dirname "$INPUT_PATH")" && pwd)/$(basename "$INPUT_PATH")"
INPUT_DIR="$(dirname "$INPUT_ABS")"
INPUT_BASE="$(basename "$INPUT_ABS")"
INPUT_STEM="${INPUT_BASE%.*}"

if [[ -z "$OUTPUT_PATH" ]]; then
  OUTPUT_ABS="${INPUT_DIR}/${INPUT_STEM}-long.png"
else
  OUT_DIR_RAW="$(dirname "$OUTPUT_PATH")"
  mkdir -p "$OUT_DIR_RAW"
  OUTPUT_ABS="$(cd "$OUT_DIR_RAW" && pwd)/$(basename "$OUTPUT_PATH")"
fi

if [[ "$KEEP_PDF" -eq 1 ]]; then
  PDF_ABS="${INPUT_DIR}/${INPUT_STEM}.pdf"
else
  PDF_ABS="${INPUT_DIR}/.${INPUT_STEM}-export-$$.pdf"
fi

cleanup() {
  if [[ "$KEEP_PDF" -eq 0 && -f "$PDF_ABS" ]]; then
    rm -f "$PDF_ABS"
  fi
}
trap cleanup EXIT

echo "[1/2] 正在调用 Keynote 导出矢量 PDF..."
osascript - "$INPUT_ABS" "$PDF_ABS" <<'APPLESCRIPT'
on run argv
  set inputPosix to item 1 of argv
  set pdfPosix to item 2 of argv
  set inputFile to POSIX file inputPosix
  set pdfFile to POSIX file pdfPosix
  set wasRunning to (application "Keynote" is running)

  tell application "Keynote"
    activate
    set doc to open inputFile
    delay 1.0
    export doc to pdfFile as PDF with properties {PDF image quality:Best}
    close doc saving no
    if not wasRunning then
      quit
    end if
  end tell
end run
APPLESCRIPT

if [[ ! -f "$PDF_ABS" ]]; then
  echo "错误：Keynote 未能生成 PDF 文件 \"$PDF_ABS\"" >&2
  exit 1
fi

echo "[2/2] 正在高清栅格化并拼接竖向长图..."
swift - "$PDF_ABS" "$OUTPUT_ABS" "$GAP" "$PADDING" "$TARGET_WIDTH" "$BG_HEX" <<'SWIFT'
import Foundation
import CoreGraphics
import ImageIO
import PDFKit
import UniformTypeIdentifiers

let args = CommandLine.arguments
guard args.count >= 7 else {
  fputs("参数不足\n", stderr)
  exit(1)
}

let pdfPath = args[1]
let outputPath = args[2]
let gap = max(0, Int(args[3]) ?? 28)
let padding = max(0, Int(args[4]) ?? 32)
let targetWidth = max(320, Int(args[5]) ?? 1600)
let bgHex = args[6]

func parseHexColor(_ hex: String) -> (CGFloat, CGFloat, CGFloat) {
  let clean = hex.trimmingCharacters(in: CharacterSet.alphanumerics.inverted)
  guard clean.count == 6, let val = UInt64(clean, radix: 16) else {
    return (9.0 / 255.0, 13.0 / 255.0, 22.0 / 255.0)
  }
  let r = CGFloat((val >> 16) & 0xFF) / 255.0
  let g = CGFloat((val >> 8) & 0xFF) / 255.0
  let b = CGFloat(val & 0xFF) / 255.0
  return (r, g, b)
}

guard let pdfDoc = PDFDocument(url: URL(fileURLWithPath: pdfPath)) else {
  fputs("错误：无法打开 PDF 文件 \(pdfPath)\n", stderr)
  exit(1)
}

let pageCount = pdfDoc.pageCount
guard pageCount > 0 else {
  fputs("错误：PDF 文件不包含任何页面。\n", stderr)
  exit(1)
}

var pages: [(page: PDFPage, bounds: CGRect, drawHeight: Int)] = []
for i in 0..<pageCount {
  guard let page = pdfDoc.page(at: i) else { continue }
  let bounds = page.bounds(for: .mediaBox)
  guard bounds.width > 0 && bounds.height > 0 else { continue }
  let scale = CGFloat(targetWidth) / bounds.width
  let drawHeight = max(1, Int((bounds.height * scale).rounded()))
  pages.append((page, bounds, drawHeight))
}

guard !pages.isEmpty else {
  fputs("错误：未读取到有效 PDF 页面。\n", stderr)
  exit(1)
}

let canvasW = targetWidth + padding * 2
let totalSlidesH = pages.reduce(0) { $0 + $1.drawHeight }
let totalGapsH = max(0, pages.count - 1) * gap
let canvasH = totalSlidesH + totalGapsH + padding * 2

let colorSpace = CGColorSpaceCreateDeviceRGB()
guard let ctx = CGContext(
  data: nil,
  width: canvasW,
  height: canvasH,
  bitsPerComponent: 8,
  bytesPerRow: 0,
  space: colorSpace,
  bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue
) else {
  fputs("错误：无法创建图像画布（\(canvasW)x\(canvasH)）。\n", stderr)
  exit(1)
}

ctx.interpolationQuality = .high
ctx.setShouldAntialias(true)
ctx.setAllowsFontSmoothing(true)
ctx.setShouldSmoothFonts(true)

// 填充深空背景色
let (bgR, bgG, bgB) = parseHexColor(bgHex)
ctx.setFillColor(red: bgR, green: bgG, blue: bgB, alpha: 1.0)
ctx.fill(CGRect(x: 0, y: 0, width: canvasW, height: canvasH))

// CoreGraphics 坐标原点在左下角，自上而下依次绘制每一页矢量 PDF
var currentTopY = canvasH - padding
for item in pages {
  let slideH = item.drawHeight
  let drawY = currentTopY - slideH
  let rect = CGRect(x: padding, y: drawY, width: targetWidth, height: slideH)

  ctx.saveGState()
  ctx.clip(to: rect)
  ctx.translateBy(x: CGFloat(padding), y: CGFloat(drawY))
  let scaleX = CGFloat(targetWidth) / item.bounds.width
  let scaleY = CGFloat(slideH) / item.bounds.height
  ctx.scaleBy(x: scaleX, y: scaleY)
  ctx.translateBy(x: -item.bounds.origin.x, y: -item.bounds.origin.y)
  item.page.draw(with: .mediaBox, to: ctx)
  ctx.restoreGState()

  // 极细边框区分相邻深色幻灯片边界
  ctx.setStrokeColor(red: 148.0 / 255.0, green: 163.0 / 255.0, blue: 184.0 / 255.0, alpha: 0.25)
  ctx.setLineWidth(1.0)
  ctx.stroke(rect.insetBy(dx: 0.5, dy: 0.5))

  currentTopY = drawY - gap
}

guard let stitched = ctx.makeImage() else {
  fputs("错误：合成图像失败。\n", stderr)
  exit(1)
}

let outURL = URL(fileURLWithPath: outputPath)
let ext = outURL.pathExtension.lowercased()
let isJpeg = (ext == "jpg" || ext == "jpeg")
let uti: CFString = isJpeg ? UTType.jpeg.identifier as CFString : UTType.png.identifier as CFString

guard let dest = CGImageDestinationCreateWithURL(outURL as CFURL, uti, 1, nil) else {
  fputs("错误：无法创建输出文件 \(outputPath)\n", stderr)
  exit(1)
}

let props: CFDictionary? = isJpeg
  ? [kCGImageDestinationLossyCompressionQuality: 0.92] as CFDictionary
  : nil

CGImageDestinationAddImage(dest, stitched, props)
guard CGImageDestinationFinalize(dest) else {
  fputs("错误：写入输出图片失败 \(outputPath)\n", stderr)
  exit(1)
}

print("已合成 \(pages.count) 页幻灯片 -> \(canvasW)x\(canvasH) px")
SWIFT

FILE_SIZE="$(du -h "$OUTPUT_ABS" | awk '{print $1}')"
echo "完成：${OUTPUT_ABS}（${FILE_SIZE}）"
if [[ "$KEEP_PDF" -eq 1 ]]; then
  echo "PDF 已保留：${PDF_ABS}"
fi
