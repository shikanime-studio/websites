export interface Product {
  id: string;
  name: string;
  purpose: string;
  audience: string;
  href: string;
  description: string;
}

/** What the studio makes, in the order the ecosystem lists it. */
export const products: readonly Product[] = [
  {
    id: "01",
    name: "Fade",
    purpose: "Photo editing",
    audience: "Photographers",
    href: "https://fade.shikanime.studio",
    description:
      "Develop your photos in the browser, straight from their folder. They never leave your computer.",
  },
  {
    id: "02",
    name: "Hikari",
    purpose: "Photoshoots",
    audience: "Cosplayers and photographers",
    href: "https://hikari.shikanime.studio",
    description:
      "Take a cosplay photoshoot from the request to the delivered photos, on one private link.",
  },
  {
    id: "03",
    name: "Reiya",
    purpose: "Community",
    audience: "Fans and makers",
    href: "https://reiya.shikanime.studio",
    description:
      "Find makers, conventions and merch drops, and follow the ones you love.",
  },
  {
    id: "04",
    name: "Transfert",
    purpose: "File sharing",
    audience: "Anyone with files to send",
    href: "https://transfert.shikanime.studio",
    description: "Send files with a link that expires.",
  },
  {
    id: "05",
    name: "Accounts",
    purpose: "Sign-in",
    audience: "Everyone who uses our apps",
    href: "https://accounts.shikanime.studio",
    description: "One account for every studio app that asks you to sign in.",
  },
  {
    id: "06",
    name: "Docs",
    purpose: "Knowledge",
    audience: "The curious",
    href: "https://docs.shikanime.studio",
    description: "Read how the studio works behind the scenes.",
  },
];
