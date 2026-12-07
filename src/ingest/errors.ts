export type IngestErrorCode =
  | "NOTES_NOT_FOUND"
  | "NOTES_EMPTY"
  | "README_NOT_FOUND"
  | "INVALID_GITHUB_URL"
  | "GITHUB_NOT_FOUND"
  | "GITHUB_RATE_LIMITED"
  | "GITHUB_API_ERROR";

export class IngestError extends Error {
  readonly code: IngestErrorCode;
  readonly suggestion: string;
  readonly status?: number;

  constructor(code: IngestErrorCode, message: string, suggestion: string, status?: number) {
    super(`${message}\nSuggestion: ${suggestion}`);
    this.name = "IngestError";
    this.code = code;
    this.suggestion = suggestion;
    this.status = status;
  }
}
