const CONNECTION_URL_PATTERN = /postgres(?:ql)?:\/\/[^\s"'`<>]+/gi;

const MASKED_CONNECTION_URL = "postgresql://***";

export function sanitizeConnectionText(value: string): string {
  return value.replace(CONNECTION_URL_PATTERN, MASKED_CONNECTION_URL);
}

export function getConnectionErrorCode(error: unknown): string | undefined {
  if (typeof error !== "object" || error === null) {
    return undefined;
  }

  const code = (error as { code?: unknown }).code;
  if (typeof code === "string" && code.length > 0) {
    return code;
  }

  const cause = (error as { cause?: unknown }).cause;
  if (typeof cause === "object" && cause !== null) {
    const causeCode = (cause as { code?: unknown }).code;
    if (typeof causeCode === "string" && causeCode.length > 0) {
      return causeCode;
    }
  }

  return undefined;
}

export function sanitizeConnectionError(error: unknown): string {
  const parts: string[] = [];

  if (error instanceof Error) {
    if (error.message) {
      parts.push(sanitizeConnectionText(error.message));
    }

    const cause = error.cause;
    if (cause instanceof Error && cause.message) {
      parts.push(`causa: ${sanitizeConnectionText(cause.message)}`);
    }
  } else {
    parts.push(sanitizeConnectionText(String(error)));
  }

  const code = getConnectionErrorCode(error);
  const message = parts.filter((part) => part.length > 0).join(" - ");

  return code ? `${message} (code: ${code})` : message;
}
