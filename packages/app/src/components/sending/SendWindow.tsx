import type { FileToSend, SentLink } from "../../sending/files";
import { Dialog, DialogHeader } from "@astryxdesign/core/Dialog";
import { Layout, LayoutContent } from "@astryxdesign/core/Layout";
import { StudioI18n } from "@shikanime-studio/design/i18n";
import { useState } from "react";
import { noDraft } from "../../sending/draft";
import { useSending } from "../../sending/use-sending";
import { sendingWords, useSendingWords } from "../../sending/words";
import { LinkSent } from "./LinkSent";
import { SendForm } from "./SendForm";
import { SendingFiles } from "./SendingFiles";
import { TransfertDoor } from "./TransfertDoor";

export interface SendWindowProps {
  /** The name of the app that has the files. */
  app: string;
  files: readonly FileToSend[];
  /** What the link is called, unless they write something else. */
  title: string;
  isOpen: boolean;
  /** They are where they were before. */
  onClose: () => void;
  onSent?: (link: SentLink) => void;
}

/**
 * Sends files of any app with a Transfert link, without leaving the page. The
 * app has to answer at `/rpc/send`: see `sending/server`.
 */
export function SendWindow(props: SendWindowProps) {
  return (
    <StudioI18n catalogs={sendingWords}>
      <SendDialog {...props} />
    </StudioI18n>
  );
}

function SendDialog({ isOpen, onClose, ...rest }: SendWindowProps) {
  const t = useSendingWords();
  const [isWorking, setIsWorking] = useState(false);
  // What is under way ends with its own button, and not by a slip.
  const onOpenChange = (open: boolean) =>
    open || isWorking ? null : onClose();
  const title = t("sending.title");
  return (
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
              <SendStages
                {...rest}
                onClose={onClose}
                onWorking={setIsWorking}
              />
            </LayoutContent>
          }
          header={<DialogHeader onOpenChange={onOpenChange} title={title} />}
        />
      ) : null}
    </Dialog>
  );
}

function SendStages({
  app,
  files,
  title,
  onClose,
  onSent = () => {},
  onWorking,
}: Omit<SendWindowProps, "isOpen"> & {
  onWorking: (isWorking: boolean) => void;
}) {
  const [draft, setDraft] = useState({ ...noDraft, title });
  const { stage, check, knock, send, stop, emailAgain } = useSending(
    files,
    (link) => {
      onWorking(false);
      onSent(link);
    },
  );
  switch (stage._tag) {
    case "Checking":
    case "Outside":
      return (
        <TransfertDoor app={app} onBack={check} onKnock={knock} stage={stage} />
      );
    case "Writing":
      return (
        <SendForm
          count={files.length}
          draft={draft}
          failure={stage.failure}
          onDraft={setDraft}
          onSend={() => {
            onWorking(true);
            send(draft);
          }}
        />
      );
    case "Working":
      return (
        <SendingFiles
          count={files.length}
          onStop={() => {
            onWorking(false);
            stop();
          }}
          step={stage.step}
        />
      );
    case "Sent":
      return (
        <LinkSent
          hasPassword={draft.password !== ""}
          link={stage.link}
          onClose={onClose}
          onEmail={(to) => emailAgain(stage.link, to)}
        />
      );
  }
}
