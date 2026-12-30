import type { Feature } from "./features";

/**
 * Which browsers can do what, beside what was tried here. A test compares this
 * with MDN's data, and fails when a browser has learned something.
 */

export const Browsers = [
  "chrome",
  "chromeAndroid",
  "firefox",
  "firefoxAndroid",
  "safari",
  "safariIos",
] as const;
export type Browser = (typeof Browsers)[number];

export type Support =
  | { readonly works: "no" }
  | {
      /** `some`: only on some computers. */
      readonly works: "yes" | "some";
      /** The first version that can. */
      readonly since: number;
    };

const no: Support = { works: "no" };
const since = (version: number): Support => ({ works: "yes", since: version });

export const support: Readonly<
  Record<Feature, Readonly<Record<Browser, Support>>>
> = {
  edits: {
    chrome: since(113),
    chromeAndroid: since(121),
    firefox: { works: "some", since: 141 },
    firefoxAndroid: no,
    safari: since(26),
    safariIos: since(26),
  },
  folders: {
    chrome: since(86),
    chromeAndroid: since(132),
    firefox: no,
    firefoxAndroid: no,
    safari: no,
    safariIos: no,
  },
  copies: {
    chrome: since(86),
    chromeAndroid: since(109),
    firefox: since(111),
    firefoxAndroid: since(111),
    safari: since(26),
    safariIos: since(26),
  },
  projects: {
    chrome: since(79),
    chromeAndroid: since(48),
    firefox: since(44),
    firefoxAndroid: since(48),
    safari: since(10.1),
    safariIos: since(10.3),
  },
  saving: {
    chrome: since(86),
    chromeAndroid: since(132),
    firefox: no,
    firefoxAndroid: no,
    safari: no,
    safariIos: no,
  },
  webp: {
    chrome: since(79),
    chromeAndroid: since(69),
    firefox: since(105),
    firefoxAndroid: since(105),
    safari: no,
    safariIos: no,
  },
  // Not in Edge, and only on computers with enough memory and room.
  asking: {
    chrome: { works: "some", since: 148 },
    chromeAndroid: no,
    firefox: no,
    firefoxAndroid: no,
    safari: no,
    safariIos: no,
  },
};
