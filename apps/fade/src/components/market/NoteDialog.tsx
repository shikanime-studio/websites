import { Button } from "@astryxdesign/core/Button";
import { Dialog, DialogHeader } from "@astryxdesign/core/Dialog";
import { Layout, LayoutContent, LayoutFooter } from "@astryxdesign/core/Layout";
import { TextArea } from "@astryxdesign/core/TextArea";
import { longest } from "@shikanime-studio/fade-sdk/shared-module";
import { useOnlineOnly } from "@shikanime-studio/foundation/use-online-only";
import { useState } from "react";
import { useWords } from "../../i18n/messages";

interface NoteDialogProps {
  title: string;
  /** Who reads the note, and what happens with it. */
  why: string;
  label: string;
  isOpen: boolean;
  isSending: boolean;
  onOpenChange: (isOpen: boolean) => void;
  /** Tells whether it arrived. What was typed stays until it did. */
  onSend: (note: string) => Promise<boolean>;
}

/** Asks for a few words, which go with what is done. */
export function NoteDialog(props: NoteDialogProps) {
  const { title, why, label, isOpen, isSending, onOpenChange, onSend } = props;
  const [note, setNote] = useState("");
  const send = async () => {
    if (!(await onSend(note.trim()))) return;
    setNote("");
    onOpenChange(false);
  };
  return (
    <Dialog
      aria-label={title}
      isOpen={isOpen}
      purpose="form"
      width={480}
      onOpenChange={onOpenChange}
    >
      <Layout
        header={
          <DialogHeader
            title={title}
            onOpenChange={() => onOpenChange(false)}
          />
        }
        content={
          <LayoutContent>
            <TextArea
              hasAutoFocus
              description={why}
              label={label}
              maxLength={longest.note}
              rows={4}
              value={note}
              width="100%"
              onChange={setNote}
            />
          </LayoutContent>
        }
        footer={
          <SendOrNot
            {...{ title, isSending }}
            isDisabled={note.trim() === ""}
            onCancel={() => onOpenChange(false)}
            onSend={() => void send()}
          />
        }
      />
    </Dialog>
  );
}

function SendOrNot({
  title,
  isDisabled,
  isSending,
  onCancel,
  onSend,
}: Pick<NoteDialogProps, "isSending" | "title"> & {
  isDisabled: boolean;
  onCancel: () => void;
  onSend: () => void;
}) {
  const t = useWords();
  const onlineOnly = useOnlineOnly();
  return (
    <LayoutFooter>
      <div className="flex justify-end gap-2">
        <Button
          label={t("market.cancel")}
          variant="secondary"
          onClick={onCancel}
        />
        <Button
          isDisabled={isDisabled}
          {...onlineOnly}
          isLoading={isSending}
          label={title}
          variant="primary"
          onClick={onSend}
        />
      </div>
    </LayoutFooter>
  );
}
