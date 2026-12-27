import { Button } from "@astryxdesign/core/Button";
import { Text } from "@astryxdesign/core/Text";
import { useState } from "react";
import { useWords } from "../i18n/messages";

/** A new link, to copy. */
export function LinkReady({
  url,
  again,
  onAgain,
}: {
  /** The path of the link on this site. */
  url: string;
  /** What the other button says. */
  again: string;
  onAgain: () => void;
}) {
  const t = useWords();
  const [copied, setCopied] = useState(false);
  const full = `${window.location.origin}${url}`;
  return (
    <div className="flex flex-col gap-3">
      <h2 className="studio-heading text-xl">{t("link.ready")}</h2>
      <code className="bg-surface border-border w-full border px-3 py-2 font-mono text-sm break-all">
        {full}
      </code>
      <Button
        clickAction={() => {
          navigator.clipboard.writeText(full).then(() => {
            setCopied(true);
            setTimeout(setCopied, 2000, false);
          });
        }}
        label={t(copied ? "link.copied" : "link.copy")}
        variant="primary"
        width="100%"
      />
      <Button
        clickAction={onAgain}
        label={again}
        variant="secondary"
        width="100%"
      />
      <Text color="secondary" size="sm">
        {t("link.hint")}
      </Text>
    </div>
  );
}
