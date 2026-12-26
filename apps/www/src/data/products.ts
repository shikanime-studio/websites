export interface Product {
  id: string;
  name: string;
  kind: string;
  runsOn: string;
  href: string;
  description: string;
}

/** What the studio makes, in the order the index lists it. */
export const products: readonly Product[] = [
  {
    id: "PRJ-01",
    name: "Fade",
    kind: "Photo editor",
    runsOn: "Your browser’s GPU",
    href: "https://fade.shikanime.studio",
    description:
      "Develops RAW and JPEG photos straight from a folder on your computer. Nothing is uploaded.",
  },
  {
    id: "PRJ-02",
    name: "Hikari",
    kind: "Photoshoots",
    runsOn: "Cloudflare Workers",
    href: "https://hikari.shikanime.studio",
    description:
      "Takes a cosplay photoshoot from the request to the delivered photos, on one private link.",
  },
  {
    id: "PRJ-03",
    name: "Reiya",
    kind: "Community",
    runsOn: "Cloudflare Workers",
    href: "https://reiya.shikanime.studio",
    description:
      "A gallery of makers, conventions and merch drops, with a feed of those you follow.",
  },
  {
    id: "PRJ-04",
    name: "Transfert",
    kind: "File sharing",
    runsOn: "Cloudflare Workers",
    href: "https://transfert.shikanime.studio",
    description: "Sends files with a link that expires.",
  },
  {
    id: "PRJ-05",
    name: "Accounts",
    kind: "Identity",
    runsOn: "Cloudflare Workers",
    href: "https://accounts.shikanime.studio",
    description: "One sign-in for every studio app.",
  },
  {
    id: "PRJ-06",
    name: "Docs",
    kind: "Knowledge",
    runsOn: "Cloudflare Workers",
    href: "https://docs.shikanime.studio",
    description: "How the studio’s platform is built and run.",
  },
];
