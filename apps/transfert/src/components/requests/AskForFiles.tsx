import type { Asked } from "./AskedFields";
import { Button } from "@astryxdesign/core/Button";
import { Dialog, DialogHeader } from "@astryxdesign/core/Dialog";
import { Layout, LayoutContent } from "@astryxdesign/core/Layout";
import { Text } from "@astryxdesign/core/Text";
import { useAtom } from "@effect/atom-react";
import { useWindowInAddress } from "@shikanime-studio/design/router";
import { FailureNote } from "@shikanime-studio/foundation/sending/failure-note";
import { LinkReady } from "@shikanime-studio/foundation/sending/link-ready";
import { useOnlineOnly } from "@shikanime-studio/foundation/use-online-only";
import { USUAL_LIFETIME } from "@shikanime-studio/transfert-sdk/details";
import { Option } from "effect";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { useState } from "react";
import { useWords } from "../../i18n/messages";
import { requestUrl } from "../../lib/requests/request-url";
import { askForFilesAtom } from "../../lib/requests/requests-atoms";
import { AskedFields } from "./AskedFields";

/** Makes a link where anyone can send files to who asks. */
export function AskForFiles() {
  const t = useWords();
  const [made, open] = useWindowInAddress("new");
  const isOpen = made === "request";
  const onOpenChange = (isNowOpen: boolean) =>
    open(isNowOpen ? "request" : null);
  const title = t("request.title");
  return (
    <>
      <Button
        label={t("request.open")}
        onClick={() => open("request")}
        variant="secondary"
        width="100%"
        {...useOnlineOnly()}
      />
      <Dialog
        aria-label={title}
        isOpen={isOpen}
        onOpenChange={onOpenChange}
        width={440}
      >
        {isOpen ? (
          <Layout
            content={
              <LayoutContent>
                <AskForm onClose={() => open(null)} />
              </LayoutContent>
            }
            header={<DialogHeader onOpenChange={onOpenChange} title={title} />}
          />
        ) : null}
      </Dialog>
    </>
  );
}

const nothingAsked: Asked = { title: "", message: "", days: USUAL_LIFETIME };

function AskForm({ onClose }: { onClose: () => void }) {
  const t = useWords();
  const onlineOnly = useOnlineOnly();
  const [asked, setAsked] = useState(nothingAsked);
  const [askAtom] = useState(askForFilesAtom);
  const [answer, ask] = useAtom(askAtom, { mode: "promiseExit" });
  const made = AsyncResult.value(answer);
  if (Option.isSome(made)) {
    return (
      <LinkReady
        again={t("request.again")}
        hint={t("request.ready")}
        onAgain={onClose}
        url={requestUrl(made.value.id)}
      />
    );
  }
  return (
    <div className="flex flex-col gap-4">
      <Text color="secondary">{t("request.lead")}</Text>
      <AskedFields asked={asked} onChange={setAsked} />
      <Button
        clickAction={async () => void (await ask(asked))}
        isDisabled={asked.title.trim() === ""}
        {...onlineOnly}
        label={t("request.make")}
        variant="primary"
        width="100%"
      />
      <FailureNote failure={Option.getOrNull(AsyncResult.error(answer))} />
    </div>
  );
}
