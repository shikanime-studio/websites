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
      "Open a folder and edit your photos right in the browser. Nothing to install, nothing to upload.",
  },
  Hikari: {
    audience: "Cosplayers and photographers",
    description:
      "Ask for a cosplay photoshoot, agree on the day and the place, and get the photos, all on one link.",
  },
  Reiya: {
    audience: "Fans and makers",
    description:
      "Browse merch, the artists who make it, and the conventions where they sell it.",
  },
  Transfert: {
    audience: "Anyone with files to send",
    description: "Send files with a link. After seven days they are gone.",
  },
  Accounts: {
    audience: "Everyone who uses our apps",
    description: "One account for all our apps, so you sign in once.",
  },
  Docs: {
    audience: "The curious",
    description: "See how our apps are made, and how to use them.",
  },
};

/** What the studio makes, in the order the ecosystem lists it. */
export const products: readonly Product[] = studioApps.map((app) => ({
  ...app,
  ...details[app.name],
}));
