import type { Copying } from "@shikanime-studio/foundation/copying";
import type { ComponentProps } from "react";
import type { MessageKey } from "../../i18n/messages";
import { Button } from "@astryxdesign/core/Button";
import { useCopy } from "@shikanime-studio/foundation/use-copy";
import { Check } from "lucide-react";
import { useWords } from "../../i18n/messages";

const labels: Readonly<Record<Copying["_tag"], MessageKey>> = {
  Rest: "sortie.copyLink",
  Copied: "sortie.copied",
  Refused: "sortie.notCopied",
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
      icon={state._tag === "Copied" ? <Check size={20} /> : undefined}
      label={t(labels[state._tag])}
      onClick={() => copy(new URL(url, window.location.href).href)}
      {...look}
    />
  );
}
