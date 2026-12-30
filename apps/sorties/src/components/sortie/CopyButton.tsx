import type { CopyState } from "@shikanime-studio/foundation/use-copy";
import type { ComponentProps } from "react";
import type { MessageKey } from "../../i18n/messages";
import { Button } from "@astryxdesign/core/Button";
import { useCopy } from "@shikanime-studio/foundation/use-copy";
import { Check } from "lucide-react";
import { useWords } from "../../i18n/messages";

const labels: Readonly<Record<CopyState, MessageKey>> = {
  rest: "sortie.copyLink",
  copied: "sortie.copied",
  refused: "sortie.notCopied",
};

/** Copies the whole address of a link, and says whether that worked. */
export function CopyButton({
  url,
  ...look
}: { url: string } & Pick<ComponentProps<typeof Button>, "size" | "variant">) {
  const t = useWords();
  const { state, copy } = useCopy();
  return (
    <Button
      icon={state === "copied" ? <Check size={20} /> : undefined}
      label={t(labels[state])}
      onClick={() => copy(new URL(url, window.location.href).href)}
      {...look}
    />
  );
}
