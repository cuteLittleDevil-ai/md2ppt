export const IMAGE_FETCH_TIMEOUT_MS = 5_000;
export const IMAGE_MAX_BYTES = 5 * 1024 * 1024;

const ALLOWED_IMAGE_MIME_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/jpg",
  "image/gif",
  "image/webp",
]);

export interface FetchedImage {
  dataUri: string;
  mimeType: string;
  bytes: number;
}

export type ImageFetcher = (
  url: string,
  onWarning?: (message: string) => void,
) => Promise<FetchedImage | null>;

function inferMimeFromUrl(url: string): string | null {
  const pathname = new URL(url).pathname.toLowerCase();
  if (pathname.endsWith(".png")) return "image/png";
  if (pathname.endsWith(".jpg") || pathname.endsWith(".jpeg")) return "image/jpeg";
  if (pathname.endsWith(".gif")) return "image/gif";
  if (pathname.endsWith(".webp")) return "image/webp";
  return null;
}

export async function fetchSafeImage(
  url: string,
  onWarning?: (message: string) => void,
  fetchImpl: typeof fetch = fetch,
): Promise<FetchedImage | null> {
  const warn = onWarning ?? ((msg: string) => console.warn(msg));

  let parsedUrl: URL;
  try {
    parsedUrl = new URL(url);
  } catch {
    warn(`[md2ppt] Invalid diagram image URL "${url}"; falling back to vector flowchart.`);
    return null;
  }

  if (parsedUrl.protocol !== "http:" && parsedUrl.protocol !== "https:") {
    warn(
      `[md2ppt] Unsupported image protocol "${parsedUrl.protocol}"; falling back to vector flowchart.`,
    );
    return null;
  }

  try {
    const response = await fetchImpl(parsedUrl.toString(), {
      signal: AbortSignal.timeout(IMAGE_FETCH_TIMEOUT_MS),
      headers: {
        "User-Agent": "md2ppt-cli/0.1.0",
        Accept: "image/png,image/jpeg,image/webp,image/gif,*/*;q=0.5",
      },
    });

    if (!response.ok) {
      warn(
        `[md2ppt] Failed to download diagram image (${response.status} ${response.statusText}); falling back to vector flowchart.`,
      );
      return null;
    }

    const contentLengthHeader = response.headers.get("content-length");
    if (contentLengthHeader) {
      const expectedLength = Number(contentLengthHeader);
      if (Number.isFinite(expectedLength) && expectedLength > IMAGE_MAX_BYTES) {
        warn(
          `[md2ppt] Diagram image exceeds 5MB limit (${expectedLength} bytes); falling back to vector flowchart.`,
        );
        return null;
      }
    }

    const rawContentType = response.headers
      .get("content-type")
      ?.split(";")[0]
      ?.trim()
      .toLowerCase();
    const mimeType =
      rawContentType && ALLOWED_IMAGE_MIME_TYPES.has(rawContentType)
        ? rawContentType === "image/jpg"
          ? "image/jpeg"
          : rawContentType
        : inferMimeFromUrl(parsedUrl.toString());

    if (!mimeType || !ALLOWED_IMAGE_MIME_TYPES.has(mimeType)) {
      warn(
        `[md2ppt] Unsupported diagram image content-type "${rawContentType ?? "unknown"}"; falling back to vector flowchart.`,
      );
      return null;
    }

    const chunks: Uint8Array[] = [];
    let totalBytes = 0;

    if (response.body) {
      const reader = response.body.getReader();
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (value) {
          totalBytes += value.byteLength;
          if (totalBytes > IMAGE_MAX_BYTES) {
            await reader.cancel();
            warn(
              "[md2ppt] Diagram image exceeded 5MB while downloading; falling back to vector flowchart.",
            );
            return null;
          }
          chunks.push(value);
        }
      }
    } else {
      const arrayBuffer = await response.arrayBuffer();
      if (arrayBuffer.byteLength > IMAGE_MAX_BYTES) {
        warn("[md2ppt] Diagram image exceeded 5MB limit; falling back to vector flowchart.");
        return null;
      }
      chunks.push(new Uint8Array(arrayBuffer));
      totalBytes = arrayBuffer.byteLength;
    }

    if (totalBytes === 0) {
      warn("[md2ppt] Downloaded diagram image is empty; falling back to vector flowchart.");
      return null;
    }

    const buffer = Buffer.concat(chunks);
    return {
      dataUri: `${mimeType};base64,${buffer.toString("base64")}`,
      mimeType,
      bytes: totalBytes,
    };
  } catch (error) {
    warn(
      `[md2ppt] Diagram image download error (${error instanceof Error ? error.message : String(error)}); falling back to vector flowchart.`,
    );
    return null;
  }
}
