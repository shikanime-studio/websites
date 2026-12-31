/** Only what can be sent on as text. */
export const plainOf = (value: unknown): unknown =>
  JSON.parse(JSON.stringify(value) ?? "null");
