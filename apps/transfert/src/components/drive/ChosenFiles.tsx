import type { ShownFile } from "../../lib/drive/drive-atoms";
import { Button } from "@astryxdesign/core/Button";
import { Dialog } from "@astryxdesign/core/Dialog";
import { useLanguage } from "@shikanime-studio/design/i18n";
import { LinkReady } from "@shikanime-studio/foundation/sending/link-ready";
import { FileSize } from "@shikanime-studio/std";
import { useState } from "react";
import { useWords } from "../../i18n/messages";
import { SendLink } from "./SendLink";

/** What can be done with the files that are chosen, always in sight. */
export function ChosenFiles({
  files,
  onClear,
}: {
  files: readonly ShownFile[];
  onClear: () => void;
}) {
  const t = useWords();
  const language = useLanguage();
  const [url, setUrl] = useState<string | null>(null);
  const size = files.reduce((sum, file) => sum + file.size, 0);
  const done = () => {
    setUrl(null);
    onClear();
  };
  return (
    <>
      {files.length > 0 ? (
        <section
          aria-label={t("drive.chosenFiles")}
          className="border-border bg-body sticky bottom-4 z-10 max-md:bottom-[calc(var(--studio-tabs-height)+env(safe-area-inset-bottom)+1rem)] flex flex-wrap items-center justify-between gap-3 border p-3"
        >
          <span className="text-sm">
            {t("drive.chosen", {
              count: files.length,
              size: FileSize.format(size, language),
            })}
          </span>
          <span className="flex gap-2">
            <Button
              label={t("drive.clear")}
              onClick={onClear}
              variant="ghost"
            />
            <SendLink files={files} onMade={setUrl} />
          </span>
        </section>
      ) : null}
      <Dialog
        isOpen={url !== null}
        onOpenChange={(isOpen) => (isOpen ? null : done())}
      >
        {url === null ? null : (
          <LinkReady
            again={t("drive.done")}
            onAgain={done}
            url={`${window.location.origin}${url}`}
          />
        )}
      </Dialog>
    </>
  );
}
