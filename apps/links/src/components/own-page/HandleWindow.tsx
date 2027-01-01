import { Button } from "@astryxdesign/core/Button";
import { Dialog, DialogHeader } from "@astryxdesign/core/Dialog";
import { Layout, LayoutContent } from "@astryxdesign/core/Layout";
import { useWindowInAddress } from "@shikanime-studio/design/router";
import { useWords } from "../../i18n/messages";
import { HandleWindowName } from "../../lib/links/search";
import { HandleForm } from "./HandleForm";

/** Gives the page its address, which is the handle of who it is of. */
export function HandleWindow() {
  const t = useWords();
  const [shown, show] = useWindowInAddress("show");
  const isOpen = shown === HandleWindowName;
  const title = t("own.chooseHandle");
  const change = (isNowOpen: boolean) => (isNowOpen ? null : show(null));
  return (
    <>
      <Button
        label={title}
        onClick={() => show(HandleWindowName)}
        variant="primary"
      />
      <Dialog
        aria-label={title}
        isOpen={isOpen}
        onOpenChange={change}
        width={440}
      >
        {isOpen ? (
          <Layout
            content={
              <LayoutContent>
                <HandleForm onDone={() => show(null)} />
              </LayoutContent>
            }
            header={<DialogHeader onOpenChange={change} title={title} />}
          />
        ) : null}
      </Dialog>
    </>
  );
}
