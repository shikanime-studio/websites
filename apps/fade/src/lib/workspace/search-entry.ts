import type { SearchEntry as Entry } from "@shikanime-studio/foundation/search";
import type { LucideIcon } from "lucide-react";

/** An entry of Fade, whose icon is drawn once it is found. */
export interface SearchEntry extends Omit<Entry, "icon"> {
  readonly icon?: LucideIcon;
}
