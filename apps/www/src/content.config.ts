import { glob } from "astro/loaders";
import { z } from "astro/zod";
import { defineCollection } from "astro:content";

/** What the studio owes everyone, in a folder for each language. */
const legal = defineCollection({
  loader: glob({ base: "./src/content/legal", pattern: "*/*.md" }),
  schema: z.strictObject({
    title: z.string().min(1),
    summary: z.string().min(1),
    updated: z.date(),
  }),
});

export const collections = { legal };
