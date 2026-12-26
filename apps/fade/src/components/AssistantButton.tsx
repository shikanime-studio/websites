import { Button } from "@astryxdesign/core/Button";
import { useMediaQuery } from "@astryxdesign/core/hooks";
import { useAtomValue } from "@effect/atom-react";
import { Bot } from "lucide-react";
import { assistantStateAtom } from "../lib/assistant-atoms";

interface AssistantButtonProps {
  onClick: () => void;
}

/** Says that an assistant can see the photos, for as long as it can. */
export function AssistantButton({ onClick }: AssistantButtonProps) {
  const { connected } = useAtomValue(assistantStateAtom);
  const isSmall = useMediaQuery("(max-width: 639px)");
  if (connected.size === 0) return null;
  return (
    <Button
      icon={<Bot className="h-4 w-4" />}
      isIconOnly={isSmall}
      label="Assistant connected"
      onClick={onClick}
      size="sm"
      variant="ghost"
    />
  );
}
