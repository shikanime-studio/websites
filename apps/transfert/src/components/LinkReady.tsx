import { Button } from "@astryxdesign/core/Button";
import { Text } from "@astryxdesign/core/Text";
import { useState } from "react";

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
  const [copied, setCopied] = useState(false);
  const full = `${window.location.origin}${url}`;
  return (
    <div className="flex flex-col gap-3">
      <h2 className="studio-heading text-xl">Link ready</h2>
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
        label={copied ? "Copied!" : "Copy link"}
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
        Anyone with this link can download until it expires.
      </Text>
    </div>
  );
}
