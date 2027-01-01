import { useMediaQuery } from "@astryxdesign/core/hooks";
import { useAtomValue } from "@effect/atom-react";
import { AssistantIcon, StudioIconButton } from "@shikanime-studio/design";
import { useStudioWords } from "@shikanime-studio/design/i18n";
import { sectionAddress } from "@shikanime-studio/design/settings";
import {
  assistantStateAtom,
  isAssistantHereAtom,
} from "../../assistant/assistant-atoms";
import { AssistantSection } from "../../assistant/section";

/**
 * Says that an assistant uses the app, for as long as it is connected, and
 * whether what it asked for last went through our server.
 */
export function AssistantButton({
  settings,
}: {
  /** The page to see what it does on, and stop it, with its search. */
  settings: string;
}) {
  const words = useStudioWords();
  const isHere = useAtomValue(isAssistantHereAtom);
  const { last } = useAtomValue(assistantStateAtom);
  const isSmall = useMediaQuery("(max-width: 639px)");
  if (!isHere) return null;
  const [pathname = "", search = ""] = settings.split("?");
  return (
    <StudioIconButton
      href={sectionAddress(pathname, search, AssistantSection)}
      icon={<AssistantIcon />}
      isIconOnly={isSmall}
      label={
        last?.way === "room"
          ? words.assistantConnectedOnline
          : words.assistantConnected
      }
      size="sm"
      variant="ghost"
    />
  );
}
