import type { Position, SharedLocation } from "./live";
import { Option, Schema } from "effect";
import { SharedLocations } from "./live";

const readAnswer = Schema.decodeUnknownOption(SharedLocations);

const addressOf = (token: string): string => `/api/share/${token}/location`;

/** Where everyone who shares it is. Nobody, when the server doesn't say. */
export async function readLocations(
  token: string,
): Promise<readonly SharedLocation[]> {
  const response = await fetch(addressOf(token));
  if (!response.ok) return [];
  return Option.match(readAnswer(await response.json()), {
    onNone: () => [],
    onSome: ({ locations }) => locations,
  });
}

export async function sendLocation(
  token: string,
  position: Position,
): Promise<void> {
  const response = await fetch(addressOf(token), {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(position),
  });
  if (!response.ok) throw new Error(String(response.status));
}

/**
 * A fetch dies with the page, so this asks with a beacon first. If that is
 * lost too, the position goes when it is no longer sent.
 */
export async function forgetLocation(token: string): Promise<void> {
  const body = JSON.stringify({ stop: true });
  if (navigator.sendBeacon(addressOf(token), body)) return;
  await fetch(addressOf(token), { method: "DELETE", keepalive: true });
}
