import { Button } from "@astryxdesign/core/Button";
import { Dialog, DialogHeader } from "@astryxdesign/core/Dialog";
import { Layout, LayoutContent, LayoutFooter } from "@astryxdesign/core/Layout";
import { useId } from "react";
import { useWords } from "../../i18n/messages";
import { SavePresetForm } from "./SavePresetForm";

/** Saves what was done to the photo as a preset for others. */
export function SavePreset({
  isOpen,
  onClose,
}: {
  isOpen: boolean;
  onClose: () => void;
}) {
  const t = useWords();
  const form = useId();
  const close = (isOpen: boolean) => (isOpen ? null : onClose());
  return (
    <Dialog
      aria-label={t("presets.save")}
      isOpen={isOpen}
      width={440}
      onOpenChange={close}
    >
      {isOpen && (
        <Layout
          header={
            <DialogHeader title={t("presets.save")} onOpenChange={close} />
          }
          content={
            <LayoutContent>
              <SavePresetForm id={form} onSaved={onClose} />
            </LayoutContent>
          }
          footer={
            <LayoutFooter>
              <Button
                form={form}
                label={t("presets.save.do")}
                type="submit"
                variant="primary"
              />
            </LayoutFooter>
          }
        />
      )}
    </Dialog>
  );
}
