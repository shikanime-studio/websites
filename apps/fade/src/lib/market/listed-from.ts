import type { ListedPlugin } from "@shikanime-studio/effects/listed";
import type { SharedModule } from "@shikanime-studio/fade-sdk/shared-module";

/** A shared module as the rest of Fade knows those of the marketplace. */
export const listedFrom = ({
  module: id,
  words: { name, author, about, tags },
  content,
}: Pick<SharedModule, "content" | "module" | "words">): ListedPlugin => ({
  // Nobody translates it: it reads the same in every language.
  ...{ id, name, author, tags, about: { en: about } },
  ...content,
});
