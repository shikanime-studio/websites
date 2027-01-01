import type { Copying } from "@shikanime-studio/foundation/copying";
import type { MessageKey } from "../../i18n/messages";
import { StudioIconButton } from "@shikanime-studio/design";
import { useCopy } from "@shikanime-studio/foundation/use-copy";
import { Check, Link2 } from "lucide-react";
import { useWords } from "../../i18n/messages";

const said: Readonly<Record<Copying["_tag"], MessageKey>> = {
  Rest: "own.copy",
  Copied: "own.copied",
  Refused: "own.notCopied",
};

/** Copies where the page is, to send it around. */
export function CopyAddress({
  url,
  isDisabled = false,
  tooltip,
}: {
  url: string;
  isDisabled?: boolean;
  /** Why it is greyed. */
  tooltip?: string;
}) {
  const t = useWords();
  const { state, copy } = useCopy();
  const Icon = state._tag === "Copied" ? Check : Link2;
  return (
    <StudioIconButton
      icon={<Icon className="size-4" />}
      isDisabled={isDisabled}
      label={t(said[state._tag])}
      onClick={() => copy(url)}
      tooltip={tooltip ?? t(said[state._tag])}
      variant="secondary"
    />
  );
}
