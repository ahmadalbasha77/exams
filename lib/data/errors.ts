export type DataErrorCode = "duplicate" | "not_found" | "in_use" | "unknown";

export class DataError extends Error {
  constructor(
    public code: DataErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "DataError";
  }
}
