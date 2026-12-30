import { useMediaQuery } from "@astryxdesign/core/hooks";
import { useAtomValue } from "@effect/atom-react";
import { StudioIconButton } from "@shikanime-studio/design";
import { Bot } from "lucide-react";
import { useWords } from "../../i18n/messages";
import { assistantStateAtom } from "../../lib/assistant/assistant-atoms";

interface AssistantButtonProps {
  /** Where to see what it does, and stop it. */
  href: string;
}

/** Says that an assistant can see the photos, for as long as it can. */
export function AssistantButton({ href }: AssistantButtonProps) {
  const t = useWords();
  const { connected } = useAtomValue(assistantStateAtom);
  const isSmall = useMediaQuery("(max-width: 639px)");
  if (connected.size === 0) return null;
  return (
    <StudioIconButton
      icon={<Bot className="h-4 w-4" />}
      isIconOnly={isSmall}
      label={t("assistant.connected")}
      href={href}
      size="sm"
      variant="ghost"
    />
  );
}
