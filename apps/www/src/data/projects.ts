import type { ImageMetadata } from "astro";
import infinityHorizons from "../assets/infinity-horizon-logo.webp";
import projectElkia from "../assets/project-elkia-logo.webp";

export interface Project {
  name: string;
  logo: ImageMetadata;
  href: string;
  description: string;
}

/** What the studio dreams up beyond its apps. */
export const projects: readonly Project[] = [
  {
    name: "Infinity Horizons",
    logo: infinityHorizons,
    href: "https://shikanime.notion.site/Infinity-Horizons-f0a47e34242b48109c20139ce5242890",
    description:
      "An experience, a universe and a movement that captures the very essence of anime, comics and games.",
  },
  {
    name: "Project Elkia",
    logo: projectElkia,
    href: "https://shikanime.notion.site/Project-Elkia-7546ce161bf14ea9b08f380c988b472f",
    description:
      "A universe that is constantly evolving, with new stories to be told and new adventures to be had.",
  },
];
