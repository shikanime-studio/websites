/** Something that the server shows people while no page is open. */
export interface Notice {
  readonly title: string;
  readonly body: string;
  /** A later one with the same tag takes the place of the first. */
  readonly tag: string;
  /** The page of the app that it leads to. */
  readonly url: string;
}

/** What each part is until it is read. */
const nothing: Partial<Record<keyof Notice, unknown>> = {};

const isText = (value: unknown): value is string => typeof value === "string";

/** What the server pushed, or null for what is not a notice of this app. */
export function readNotice(pushed: string, origin: string): Notice | null {
  let said: unknown;
  try {
    said = JSON.parse(pushed);
  } catch {
    return null;
  }
  if (typeof said !== "object" || said === null) return null;
  const { title, body, tag, url } = { ...nothing, ...said };
  return isText(title) &&
    title !== "" &&
    isText(body) &&
    isText(tag) &&
    isText(url) &&
    URL.canParse(url) &&
    new URL(url).origin === origin
    ? { title, body, tag, url }
    : null;
}
