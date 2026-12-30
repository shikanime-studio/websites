import { useMediaQuery } from "@astryxdesign/core/hooks";
import { useAtomValue } from "@effect/atom-react";
import { AssistantIcon, StudioIconButton } from "@shikanime-studio/design";
import { useStudioWords } from "@shikanime-studio/design/i18n";
import { sectionAddress } from "@shikanime-studio/design/settings";
import { assistantStateAtom } from "../../assistant/assistant-atoms";
import { AssistantSection } from "../../assistant/section";

/** Says that an assistant can use the app, for as long as it can. */
export function AssistantButton({
  settings,
}: {
  /** The page to see what it does on, and stop it, with its search. */
  settings: string;
}) {
  const words = useStudioWords();
  const { connected } = useAtomValue(assistantStateAtom);
  const isSmall = useMediaQuery("(max-width: 639px)");
  if (connected.size === 0) return null;
  const [pathname = "", search = ""] = settings.split("?");
  return (
    <StudioIconButton
      href={sectionAddress(pathname, search, AssistantSection)}
      icon={<AssistantIcon />}
      isIconOnly={isSmall}
      label={words.assistantConnected}
      size="sm"
      variant="ghost"
    />
  );
}
