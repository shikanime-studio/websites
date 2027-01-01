import { Button } from "@astryxdesign/core/Button";
import { StudioPageHeader } from "@shikanime-studio/design";
import { useWords } from "../../i18n/messages";
import { SITE } from "../../lib/config";
import { pageOf } from "../../lib/profiles";
import { CodeWindow } from "./CodeWindow";
import { CopyAddress } from "./CopyAddress";
import { HandleWindow } from "./HandleWindow";

/** Where the page is for others, or how to give it a place. */
export function OwnHeader({
  handle,
  isOpen,
}: {
  handle: string | null;
  /** Whether others find something there. */
  isOpen: boolean;
}) {
  const t = useWords();
  if (handle === null) {
    return (
      <StudioPageHeader
        actions={<HandleWindow />}
        lede={t("own.noHandle")}
        title={t("own.title")}
      />
    );
  }
  const url = `${SITE}${pageOf(handle)}`;
  const off = isOpen ? {} : { isDisabled: true, tooltip: t("own.none") };
  return (
    <StudioPageHeader
      actions={
        <>
          <Button
            href={pageOf(handle)}
            label={t("own.open")}
            variant="secondary"
            {...off}
          />
          <CodeWindow handle={handle} url={url} {...off} />
          <CopyAddress url={url} {...off} />
        </>
      }
      lede={`${new URL(SITE).host}${pageOf(handle)}`}
      title={t("own.title")}
    />
  );
}
