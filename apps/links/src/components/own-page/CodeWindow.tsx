import { Dialog, DialogHeader } from "@astryxdesign/core/Dialog";
import { Layout, LayoutContent } from "@astryxdesign/core/Layout";
import { StudioIconButton } from "@shikanime-studio/design";
import { useWindowInAddress } from "@shikanime-studio/design/router";
import { Option } from "effect";
import { QrCode } from "lucide-react";
import { useWords } from "../../i18n/messages";
import { CodeWindowName } from "../../lib/links/search";
import { qrCodeOf } from "../../lib/qr-code/qr-code";
import { PageCode } from "./PageCode";

const addressOf = (url: string) => {
  const { host, pathname } = new URL(url);
  return `${host}${pathname}`;
};

/** Shows the QR code of the page, for someone who stands beside them. */
export function CodeWindow({
  url,
  handle,
  isDisabled = false,
  tooltip,
}: {
  /** The whole address of the page. */
  url: string;
  handle: string;
  isDisabled?: boolean;
  /** Why it is greyed. */
  tooltip?: string;
}) {
  const t = useWords();
  const [shown, show] = useWindowInAddress("show");
  const code = Option.getOrNull(qrCodeOf(url));
  const isOpen = shown === CodeWindowName && !isDisabled && code !== null;
  const title = t("code.title");
  const change = (isNowOpen: boolean) => (isNowOpen ? null : show(null));
  return (
    <>
      <StudioIconButton
        icon={<QrCode className="size-4" />}
        isDisabled={isDisabled}
        label={title}
        onClick={() => show(CodeWindowName)}
        tooltip={tooltip ?? title}
        variant="secondary"
      />
      <Dialog
        aria-label={title}
        isOpen={isOpen}
        onOpenChange={change}
        width={400}
      >
        {isOpen ? (
          <Layout
            content={
              <LayoutContent>
                <PageCode address={addressOf(url)} code={code} name={handle} />
              </LayoutContent>
            }
            header={<DialogHeader onOpenChange={change} title={title} />}
          />
        ) : null}
      </Dialog>
    </>
  );
}
