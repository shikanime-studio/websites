import type { ComponentType } from "react";
import { byName } from "./by-name";

/** Every example, by the name of its file. */
export const examples = byName(
  import.meta.glob<ComponentType>("../components/examples/*.tsx", {
    eager: true,
    import: "default",
  }),
);
