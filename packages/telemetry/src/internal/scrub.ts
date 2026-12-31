/**
 * Takes out of a text what could say who someone is, where they are, or open
 * something in their name. What is left is for us, to find what went wrong.
 */

/**
 * In this order: an address of a page can have a token in it, and what a
 * database was asked for comes after its question and can be anything.
 */
const secrets: readonly (readonly [RegExp, string])[] = [
  [/\bparams:[\s\S]*$/i, "params: [left out]"],
  [/\b[a-z][a-z\d+.-]*:\/\/[^\s"'<>]+/gi, "[address]"],
  [/[^\s@]+@[^\s@]+/g, "[email]"],
  [/\b(?:bearer|basic)\s+\S+/gi, "[token]"],
  // Tokens and ids are long, and have a digit or are longer than any word.
  [/(?=[\w~+/=-]*\d)[\w~+/=-]{20,}|[\w~+/=-]{32,}/g, "[token]"],
  [/\b\d{1,3}(?:\.\d{1,3}){3}\b/g, "[ip]"],
  // Precise enough to be a place.
  [/-?\d+\.\d{3,}/g, "[number]"],
];

/** A log is for reading. Longer than this is something that got into it. */
export const MostText = 2000;

export const scrub = (text: string): string =>
  secrets
    .reduce((left, [secret, instead]) => left.replace(secret, instead), text)
    .slice(0, MostText);

const Position = /:(\d{1,10}):(\d{1,10})\)?$/;
const CodeFile = /^[\w.-]{1,150}$/;
const CodeEnding = /\.[cm]?[jt]sx?$/;
const BeforeFile = /[/(@]/;

/**
 * A file of an address, without its folders: those can name a person. Nor the
 * version that the dev server puts after its name.
 */
export const bareFile = (address: string): string => {
  const [file = ""] = (address.split(BeforeFile).at(-1) ?? "").split("?");
  return file;
};

const InAssets = /(?:^|[/(@])assets\/[^/]*$/;

/**
 * With the folder that every build puts its files in, as Cloudflare needs it to
 * find the line that we wrote.
 */
export const builtFile = (address: string): string => {
  const file = bareFile(address);
  return InAssets.test(address) ? `assets/${file}` : file;
};

/**
 * The file and position that a frame ends with. Taken apart in steps, as one
 * pattern for all of it takes very long on a text made to be slow.
 */
function placeOf(
  frame: string,
  fileOf: (address: string) => string,
): string | null {
  const position = Position.exec(frame);
  if (!position) return null;
  const [, row, column] = position;
  const address = frame.slice(0, position.index).split(" ").at(-1) ?? "";
  const file = bareFile(address);
  return CodeFile.test(file) && CodeEnding.test(file)
    ? `${fileOf(address)}:${row}:${column}`
    : null;
}

/** `at name (place)` in Chrome and Workers, `name@place` in Firefox and Safari. */
const FrameName = /^(?:at (?:async )?([\w.$<>]+) \(|([\w.$<>/]+)@)/;

/** Enough to find the place. */
export const MostFrames = 10;

/** Names that a build makes up can be long. */
export const MostName = 100;

/** Without a name, a frame of Firefox still has the sign before its address. */
const FirefoxFrame = /^[^\s@]*@[a-z-]+:\/\//;

/**
 * Chrome has the message above the stack, and it can look like a frame of
 * another browser. Those have no message there.
 */
function framesOf(stack: string): readonly string[] {
  const lines = stack.split("\n").map((line) => line.trim());
  const chrome = lines.filter((line) => line.startsWith("at "));
  return chrome.length > 0
    ? chrome
    : lines.filter((line) => FirefoxFrame.test(line));
}

/** Where in the code an error was: each file and line, without its message. */
export const placesOf = (stack: string, fileOf = bareFile): string =>
  framesOf(stack)
    .flatMap((frame) => {
      const place = placeOf(frame, fileOf);
      if (place === null) return [];
      const [, chrome, firefox] = FrameName.exec(frame) ?? [];
      const name = (chrome ?? firefox ?? "?").slice(0, MostName);
      return [`${name} ${place}`];
    })
    .slice(0, MostFrames)
    .join("\n");

/** What of any value may be written down. */
export type Plain =
  | string
  | number
  | boolean
  | null
  | { readonly [key: string]: Plain };

/**
 * Of an object only its tag, its whole numbers and what is yes or no: its texts
 * can be the names of people and of their files.
 */
export function plainOf(value: unknown): Plain {
  if (typeof value === "string") return scrub(value);
  if (typeof value === "boolean" || value === null) return value;
  if (typeof value === "number") return Math.round(value);
  if (typeof value !== "object") return typeof value;
  return Object.fromEntries(
    Object.entries(value).flatMap(([key, part]: [string, unknown]) =>
      key === "_tag" || typeof part === "boolean" || Number.isInteger(part)
        ? [[key, plainOf(part)]]
        : [],
    ),
  );
}
