import { Button } from "@astryxdesign/core/Button";
import { copyLabel } from "@shikanime-studio/foundation/sending/words";
import { Check, Link2, Share2 } from "lucide-react";
import { usePassOn } from "../../hooks/market/usePassOn";
import { useWords } from "../../i18n/messages";

/** The link to a module, for the phone's own sheet or for the clipboard. */
export function PassModuleOn({
  module,
  name,
}: {
  module: string;
  name: string;
}) {
  const t = useWords();
  const { by, state, passOn } = usePassOn({ module, name });
  const CopyIcon = state._tag === "Copied" ? Check : Link2;
  const Icon = by === "sheet" ? Share2 : CopyIcon;
  return (
    <Button
      clickAction={passOn}
      icon={<Icon className="h-4 w-4" />}
      label={t("market.linkTo", { name })}
      size="sm"
      variant="secondary"
    >
      <span aria-live="polite">
        {t(by === "sheet" ? "market.linkSend" : copyLabel[state._tag])}
      </span>
    </Button>
  );
}
