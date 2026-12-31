import { StudioIconButton } from "@shikanime-studio/design";
import { copyLabel } from "@shikanime-studio/foundation/sending/words";
import { useCopy } from "@shikanime-studio/foundation/use-copy";
import { Check, Link2 } from "lucide-react";
import { useWords } from "../../i18n/messages";

/** Copies the address of a link, from its row. */
export function CopyLinkButton({ id, name }: { id: string; name: string }) {
  const t = useWords();
  const { state, copy } = useCopy();
  const Icon = state._tag === "Copied" ? Check : Link2;
  return (
    <StudioIconButton
      icon={<Icon className="h-4 w-4" />}
      label={t("home.copy", { name })}
      onClick={() => copy(`${window.location.origin}/t/${id}`)}
      size="sm"
      tooltip={t(copyLabel[state._tag])}
      variant="ghost"
    />
  );
}
