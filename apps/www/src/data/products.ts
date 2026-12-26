import type { StudioApp } from "@shikanime-studio/design/apps";
import { studioApps } from "@shikanime-studio/design/apps";

export interface Product extends StudioApp {
  audience: string;
  description: string;
}

type Name = (typeof studioApps)[number]["name"];

const details: Record<Name, Pick<Product, "audience" | "description">> = {
  Fade: {
    audience: "Photographers",
    description:
      "Develop your photos in the browser, straight from their folder. They never leave your computer.",
  },
  Hikari: {
    audience: "Cosplayers and photographers",
    description:
      "Take a cosplay photoshoot from the request to the delivered photos, on one private link.",
  },
  Reiya: {
    audience: "Fans and makers",
    description:
      "Find makers, conventions and merch drops, and follow the ones you love.",
  },
  Transfert: {
    audience: "Anyone with files to send",
    description: "Send files with a link that expires.",
  },
  Accounts: {
    audience: "Everyone who uses our apps",
    description: "One account for every studio app that asks you to sign in.",
  },
  Docs: {
    audience: "The curious",
    description: "Read how the studio works behind the scenes.",
  },
};

/** What the studio makes, in the order the ecosystem lists it. */
export const products: readonly Product[] = studioApps.map((app) => ({
  ...app,
  ...details[app.name],
}));
