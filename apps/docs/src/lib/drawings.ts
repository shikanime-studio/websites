import type { ComponentType } from "react";
import { byName } from "./by-name";

/** Every drawing that a page can show, by the name of its file. */
export const drawings = byName(
  import.meta.glob<ComponentType>("../components/drawings/*.tsx", {
    eager: true,
    import: "default",
  }),
);
