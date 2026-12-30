import type { RenderPlugin } from "@shikanime-studio/images";
import type { MessageKey } from "./messages";
import { useWords } from "./messages";
import { useModuleWords } from "./module-words";

/** What something is called: in words of Fade, as its module, or by someone. */
export type Title = MessageKey | RenderPlugin | { readonly own: string };

/** Says a title in the language that is chosen. */
export function useTitles(): (title: Title) => string {
  const t = useWords();
  const modules = useModuleWords();
  return (title) => {
    if (typeof title === "string") return t(title);
    return "own" in title ? title.own : modules.label(title);
  };
}
