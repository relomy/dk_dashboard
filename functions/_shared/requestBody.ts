export type JsonObject = Record<string, unknown>;

function isJsonObject(value: unknown): value is JsonObject {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * Reads the request body as `unknown` and accepts only a JSON object.
 * Returns null for malformed JSON, `null`, arrays and scalars.
 */
export async function readJsonObject(
  request: Request,
): Promise<JsonObject | null> {
  let parsed: unknown;
  try {
    parsed = await request.json();
  } catch {
    return null;
  }

  return isJsonObject(parsed) ? parsed : null;
}

export function stringField(body: JsonObject, key: string): string | undefined {
  const value = body[key];
  return typeof value === "string" ? value : undefined;
}
