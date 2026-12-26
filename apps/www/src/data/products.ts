export interface Product {
  name: string;
  purpose: string;
  href: string;
  description: string;
}

/** What the studio has made for people to use, in the order the site shows. */
export const products: readonly Product[] = [
  {
    name: "Fade",
    purpose: "Photo editing",
    href: "https://fade.shikanime.studio",
    description:
      "Develop your photos in the browser, straight from their folder. They never leave your computer.",
  },
  {
    name: "Hikari",
    purpose: "Cosplay photoshoots",
    href: "https://hikari.shikanime.studio",
    description:
      "Take a cosplay photoshoot from the request to the delivered photos, on one private link.",
  },
  {
    name: "Reiya",
    purpose: "Community",
    href: "https://reiya.shikanime.studio",
    description:
      "Find makers, conventions and merch drops, and follow the ones you love.",
  },
  {
    name: "Transfert",
    purpose: "File sharing",
    href: "https://transfert.shikanime.studio",
    description: "Send files to anyone, with a link that expires.",
  },
];
