import type { SendFailure } from "@shikanime-studio/foundation/sending/failures";
import type { Lifetime } from "@shikanime-studio/transfert-sdk/details";
import { Button } from "@astryxdesign/core/Button";
import { Dialog, DialogHeader } from "@astryxdesign/core/Dialog";
import { Layout, LayoutContent } from "@astryxdesign/core/Layout";
import { Selector } from "@astryxdesign/core/Selector";
import { Text } from "@astryxdesign/core/Text";
import { TextArea } from "@astryxdesign/core/TextArea";
import { TextInput } from "@astryxdesign/core/TextInput";
import { useAtomRefresh } from "@effect/atom-react";
import { useWindowInAddress } from "@shikanime-studio/design/router";
import { FailureNote } from "@shikanime-studio/foundation/sending/failure-note";
import { LinkReady } from "@shikanime-studio/foundation/sending/link-ready";
import { useOnlineOnly } from "@shikanime-studio/foundation/use-online-only";
import {
  LifetimesInDays,
  MAX_MESSAGE_LENGTH,
  MAX_TITLE_LENGTH,
  USUAL_LIFETIME,
} from "@shikanime-studio/transfert-sdk/details";
import { Effect } from "effect";
import { useState } from "react";
import { useWords } from "../../i18n/messages";
import { requestUrl } from "../../lib/requests/request-url";
import { requestsAtom } from "../../lib/requests/requests-atoms";
import { requestsClient } from "../../lib/requests/requests-client";

/** Makes a link where anyone can send files to who asks. */
export function AskForFiles() {
  const t = useWords();
  const [made, open] = useWindowInAddress("new");
  const isOpen = made === "request";
  const onOpenChange = (isNowOpen: boolean) =>
    open(isNowOpen ? "request" : null);
  const title = t("ask.title");
  return (
    <>
      <Button
        label={t("ask.open")}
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

function AskForm({ onClose }: { onClose: () => void }) {
  const t = useWords();
  const refresh = useAtomRefresh(requestsAtom);
  const [title, setTitle] = useState("");
  const [message, setMessage] = useState("");
  const [days, setDays] = useState<Lifetime>(USUAL_LIFETIME);
  const [failure, setFailure] = useState<SendFailure | null>(null);
  const [made, setMade] = useState<string | null>(null);
  const asked = { title: title.trim(), message: message.trim(), days };

  if (made !== null) {
    return (
      <LinkReady
        again={t("ask.again")}
        hint={t("ask.ready")}
        onAgain={onClose}
        url={requestUrl(made)}
      />
    );
  }
  return (
    <div className="flex flex-col gap-4">
      <Text color="secondary">{t("ask.lead")}</Text>
      <TextInput
        description={t("ask.forHint")}
        label={t("ask.for")}
        onChange={(title) => setTitle(title.slice(0, MAX_TITLE_LENGTH))}
        value={title}
        width="100%"
      />
      <TextArea
        label={t("ask.message")}
        maxLength={MAX_MESSAGE_LENGTH}
        onChange={setMessage}
        rows={3}
        value={message}
        width="100%"
      />
      <Selector
        label={t("ask.end")}
        onChange={(value) =>
          setDays(
            LifetimesInDays.find((days) => String(days) === value) ??
              USUAL_LIFETIME,
          )
        }
        options={LifetimesInDays.map((days) => ({
          value: String(days),
          label: t("details.days", { days }),
        }))}
        value={String(days)}
        width="100%"
      />
      <Button
        clickAction={() =>
          Effect.runPromise(
            Effect.match(requestsClient.make(asked), {
              onFailure: setFailure,
              onSuccess: ({ id }) => {
                setMade(id);
                refresh();
              },
            }),
          )
        }
        isDisabled={asked.title === ""}
        label={t("ask.make")}
        variant="primary"
        width="100%"
      />
      <FailureNote failure={failure} />
    </div>
  );
}
