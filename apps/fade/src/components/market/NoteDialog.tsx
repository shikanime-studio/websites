import { Button } from "@astryxdesign/core/Button";
import { Dialog, DialogHeader } from "@astryxdesign/core/Dialog";
import { Layout, LayoutContent, LayoutFooter } from "@astryxdesign/core/Layout";
import { TextArea } from "@astryxdesign/core/TextArea";
import { longest } from "@shikanime-studio/fade-sdk/shared-module";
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
export function NoteDialog({
  title,
  why,
  label,
  isOpen,
  isSending,
  onOpenChange,
  onSend,
}: NoteDialogProps) {
  const t = useWords();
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
          <LayoutFooter>
            <div className="flex justify-end gap-2">
              <Button
                label={t("market.cancel")}
                variant="secondary"
                onClick={() => onOpenChange(false)}
              />
              <Button
                isDisabled={note.trim() === ""}
                isLoading={isSending}
                label={title}
                variant="primary"
                onClick={() => void send()}
              />
            </div>
          </LayoutFooter>
        }
      />
    </Dialog>
  );
}
