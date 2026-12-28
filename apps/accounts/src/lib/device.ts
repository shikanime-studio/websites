/** The first that fits counts: Edge also says it is Chrome, and so on. */
const BROWSERS: ReadonlyArray<readonly [RegExp, string]> = [
  [/Edg\/[\d.]+/, "Edge"],
  [/OPR\/[\d.]+/, "Opera"],
  [/Firefox\/[\d.]+/, "Firefox"],
  [/Chrome\/[\d.]+/, "Chrome"],
  [/Safari\/[\d.]+/, "Safari"],
];

const SYSTEMS: ReadonlyArray<readonly [RegExp, string]> = [
  [/Windows NT/, "Windows"],
  [/Android/, "Android"],
  [/iPhone|iPad/, "iOS"],
  [/Mac OS X/, "macOS"],
  [/Linux/, "Linux"],
];

/** The browser and the system behind a user agent, where both are known. */
export function deviceOf(
  userAgent: string | null | undefined,
): { browser: string; system: string } | undefined {
  const nameIn = (known: typeof BROWSERS) =>
    known.find(([pattern]) => pattern.test(userAgent ?? ""))?.[1];
  const browser = nameIn(BROWSERS);
  const system = nameIn(SYSTEMS);
  return browser && system ? { browser, system } : undefined;
}
