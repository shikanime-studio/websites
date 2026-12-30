import { glob } from "astro/loaders";
import { z } from "astro/zod";
import { defineCollection } from "astro:content";
import { libraryId } from "./lib/addresses";

const ending = /\.md$/;
const readme = /\/README\.md$/;

const docs = defineCollection({
  loader: glob({
    base: "./docs",
    pattern: "**/*.md",
    // The path as it is written, which is also its place in the sidebar.
    generateId: ({ entry }) => entry.replace(ending, ""),
  }),
  schema: z.strictObject({
    /** Its place among the pages of its folder. */
    sidebar_position: z.number(),
    /** Its name in the sidebar, when the title is not the one to show. */
    sidebar_label: z.string().optional(),
  }),
});

/** The packages that the apps share, each written about in its own README. */
const libraries = defineCollection({
  loader: glob({
    base: "../../packages",
    pattern: "*/README.md",
    generateId: ({ entry }) => libraryId(entry.replace(readme, "")),
  }),
  schema: z.strictObject({}),
});

export const collections = { docs, libraries };
