export function parseJsonResponse<T>(
  text: string,
  status: number,
  statusText: string,
): T {
  let result: unknown;
  try {
    result = JSON.parse(text);
  } catch {
    const detail = text
      .replace(/<[^>]*>/g, " ")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 180);
    const statusLabel = `HTTP ${status}${statusText ? ` ${statusText}` : ""}`;
    throw new Error(
      `The server returned a non-JSON response (${statusLabel})${detail ? `: ${detail}` : "."}`,
    );
  }
  if (status < 200 || status >= 300) {
    const message =
      typeof result === "object" &&
      result !== null &&
      "message" in result &&
      typeof result.message === "string"
        ? result.message
        : `The request failed (HTTP ${status}${statusText ? ` ${statusText}` : ""}).`;
    throw new Error(message);
  }
  return result as T;
}

export async function readJsonResponse<T>(response: Response): Promise<T> {
  return parseJsonResponse<T>(
    await response.text(),
    response.status,
    response.statusText,
  );
}
