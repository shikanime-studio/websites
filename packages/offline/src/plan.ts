/** What the worker knows of a request. */
export interface Asked {
  readonly method: string;
  readonly url: string;
  readonly mode: string;
  readonly destination: string;
  /** Asks for a part of a file. */
  readonly isPartial: boolean;
}

/**
 * - `page`: from the network, else from the device.
 * - `built`: from the device, as a build never changes.
 * - `picture`: from the device once it was seen. Slices of typefaces too.
 * - `network`: none of the worker's business.
 */
export type Plan = "built" | "network" | "page" | "picture";

/** What only the server can answer, or what signs people in. */
const served = /^\/(?:api|rpc)(?:\/|$)/;

export function planFor(
  { method, url, mode, destination, isPartial }: Asked,
  { origin, files }: { origin: string; files: ReadonlySet<string> },
): Plan {
  const address = new URL(url);
  if (
    method !== "GET" ||
    isPartial ||
    address.origin !== origin ||
    served.test(address.pathname)
  ) {
    return "network";
  }
  // Not for a page inside of another one, such as the prompt of Accounts.
  if (mode === "navigate") {
    return destination === "document" ? "page" : "network";
  }
  if (files.has(address.pathname)) return "built";
  // A slice of a typeface is not needed before a page shows its characters.
  return destination === "image" || destination === "font"
    ? "picture"
    : "network";
}
