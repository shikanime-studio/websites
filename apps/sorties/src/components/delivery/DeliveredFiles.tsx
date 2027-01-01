import type { LinkContents } from "@shikanime-studio/transfert-sdk/links";
import type { Delivery } from "../../lib/types";
import { Button } from "@astryxdesign/core/Button";
import { useLocale } from "@astryxdesign/core/i18n";
import { StudioLoading } from "@shikanime-studio/design";
import { useWindowInAddress } from "@shikanime-studio/design/router";
import { Loaded } from "@shikanime-studio/foundation/loading/loaded";
import { useOnlineOnly } from "@shikanime-studio/foundation/use-online-only";
import { PreviewGallery, PreviewLightbox } from "@shikanime-studio/preview";
import { FileSize } from "@shikanime-studio/std";
import {
  linkedFileUrl,
  linkedZipUrl,
} from "@shikanime-studio/transfert-sdk/links";
import { useMemo } from "react";
import { useWords } from "../../i18n/messages";
import { TRANSFERT_SITE } from "../../lib/config";
import { contentsAtom } from "../../lib/delivery/contents-atoms";
import { FilesAway } from "./FilesAway";

/** The files that someone sent at once, to look at and to save. */
export function DeliveredFiles({ delivery }: { delivery: Delivery }) {
  return (
    <Loaded
      atom={contentsAtom(delivery.transfer)}
      failed={({ cause }) => <FilesAway cause={cause} delivery={delivery} />}
      waiting={<StudioLoading size="sm" />}
    >
      {(contents) => <Contents contents={contents} delivery={delivery} />}
    </Loaded>
  );
}

interface ContentsProps {
  contents: LinkContents;
  delivery: Delivery;
}

function Contents({ contents, delivery }: ContentsProps) {
  const { files } = contents;
  const { transfer } = delivery;
  const [opened, open] = useWindowInAddress("file");
  const show = (index: number | null) => {
    open(index === null ? null : String(index + 1));
  };
  const shown = useMemo(
    () =>
      files.map(({ name, position, size }) => {
        const address = linkedFileUrl(TRANSFERT_SITE, transfer, position);
        const source = `${address}?preview`;
        return { name, size, source, downloadUrl: address };
      }),
    [files, transfer],
  );
  return (
    <div className="flex w-full flex-col gap-3">
      <PreviewGallery columns={3} files={shown} onOpen={show} />
      <SaveAll contents={contents} delivery={delivery} />
      <PreviewLightbox
        files={shown}
        onOpen={show}
        open={opened === null ? null : Number(opened) - 1}
      />
    </div>
  );
}

/** Saves the one file, or all of them together. */
function SaveAll({
  contents: { files, isZipped },
  delivery: { size, transfer },
}: ContentsProps) {
  const t = useWords();
  const lang = useLocale();
  const onlineOnly = useOnlineOnly();
  const isOne = files.length === 1;
  const isTogether = isOne || isZipped;
  return (
    <Button
      href={
        isOne
          ? linkedFileUrl(TRANSFERT_SITE, transfer, 0)
          : linkedZipUrl(TRANSFERT_SITE, transfer)
      }
      {...(!isTogether && { isDisabled: true, tooltip: t("files.oneByOne") })}
      {...onlineOnly}
      label={
        isOne
          ? t("files.save")
          : t("files.saveAll", { size: FileSize.format(size, lang) })
      }
      variant="primary"
      width="100%"
    />
  );
}
