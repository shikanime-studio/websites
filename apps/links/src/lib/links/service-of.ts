import type { PageLinkType } from "@shikanime-studio/links-sdk/contract";
import type { Service } from "../service-marks";

/** The sites of each service whose mark is known. */
const sites: Readonly<Record<string, Service>> = {
  "github.com": "github",
  "instagram.com": "instagram",
  "linkedin.com": "linkedin",
  "medium.com": "medium",
  "myanimelist.net": "myanimelist",
  "twitter.com": "x",
  "x.com": "x",
};

const names: Readonly<Record<Service, string>> = {
  github: "GitHub",
  instagram: "Instagram",
  linkedin: "LinkedIn",
  medium: "Medium",
  myanimelist: "MyAnimeList",
  x: "X",
};

const www = /^www\./;

const hostOf = (url: string): string =>
  URL.canParse(url) ? new URL(url).hostname.replace(www, "") : "";

/** The service that an address leads to, also on a site below its own. */
export const serviceOf = (url: string): Service | null => {
  const host = hostOf(url);
  const site = Object.keys(sites).find(
    (each) => host === each || host.endsWith(`.${each}`),
  );
  return site === undefined ? null : (sites[site] ?? null);
};

/** What a link is called while nobody named it. */
export const usualName = (url: string): string => {
  const service = serviceOf(url);
  return service === null ? hostOf(url) : names[service];
};

/** What stands before the name of a link. */
export const iconOf = ({
  url,
  sortie,
}: Pick<PageLinkType, "url" | "sortie">): Service | "sortie" | "web" =>
  sortie === null ? (serviceOf(url) ?? "web") : "sortie";
