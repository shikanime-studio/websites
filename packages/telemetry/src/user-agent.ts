/**
 * The first that fits: Edge and Opera say that they are Chrome as well, and
 * only Safari has no better name than a version.
 */
const browsers: readonly (readonly [string, RegExp])[] = [
  ["Edge", /\bEdg(?:A|iOS)?\/(\d+)/],
  ["Opera", /\bOPR\/(\d+)/],
  ["Samsung Internet", /\bSamsungBrowser\/(\d+)/],
  ["Firefox", /\b(?:Firefox|FxiOS)\/(\d+)/],
  ["Chrome", /\b(?:Chrome|CriOS|HeadlessChrome)\/(\d+)/],
  ["Safari", /\bVersion\/(\d+)/],
];

/** Android says that it is Linux as well, and an iPhone that it is like a Mac. */
const systems: readonly (readonly [string, RegExp])[] = [
  ["Android", /\bAndroid\b/],
  ["iOS", /\b(?:iPhone|iPad|iPod)\b/],
  ["Windows", /\bWindows\b/],
  ["macOS", /\bMacintosh\b/],
  ["ChromeOS", /\bCrOS\b/],
  ["Linux", /\bLinux\b/],
];

/**
 * Which browser it is, in the words of this file: the model of a phone is in
 * the header too, and is nobody's business.
 */
export function browserOf(userAgent: string): Readonly<Record<string, string>> {
  const found = browsers
    .map(([name, pattern]) => ({ name, major: pattern.exec(userAgent)?.[1] }))
    .find(({ major }) => major !== undefined);
  const system = systems.find(([, pattern]) => pattern.test(userAgent))?.[0];
  return {
    "user_agent.name": found?.name ?? "Other",
    "user_agent.version": found?.major?.slice(0, 5) ?? "",
    "user_agent.os.name": system ?? "Other",
  };
}
