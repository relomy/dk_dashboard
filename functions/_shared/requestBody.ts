export type JsonObject = Record<string, unknown>;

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

  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
    return null;
  }

  return parsed as JsonObject;
}

export function stringField(body: JsonObject, key: string): string | undefined {
  const value = body[key];
  return typeof value === "string" ? value : undefined;
}
