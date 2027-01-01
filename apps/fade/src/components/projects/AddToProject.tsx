import type { Picked } from "../../lib/projects/project-atoms";
import { Button } from "@astryxdesign/core/Button";
import { Dialog, DialogHeader } from "@astryxdesign/core/Dialog";
import { Layout, LayoutContent } from "@astryxdesign/core/Layout";
import { Text } from "@astryxdesign/core/Text";
import { useAtomValue } from "@effect/atom-react";
import { StudioIconButton } from "@shikanime-studio/design";
import { useWindowInAddress } from "@shikanime-studio/design/router";
import { Plus } from "lucide-react";
import { useAddPhotos } from "../../hooks/projects/useAddPhotos";
import { useWords } from "../../i18n/messages";
import { openedProjectAtom } from "../../lib/projects/project-atoms";
import { CameraConnection } from "../camera/CameraConnection";
import { AddPhotos } from "./AddPhotos";

/** Asks where more photos of the open project come from. */
export function AddToProject({ hasName }: { hasName: boolean }) {
  const project = useAtomValue(openedProjectAtom);
  const { add, isAdding } = useAddPhotos();
  const [shown, show] = useWindowInAddress("modal");
  return (
    <>
      <AddKey
        hasName={hasName}
        isDisabled={!project || isAdding}
        onAsk={() => show("add")}
      />
      <WhereFrom
        isAdding={isAdding}
        isOpen={shown === "add" && project !== null}
        onClose={() => show(null)}
        onPick={(picked) => {
          show(null);
          void add(picked);
        }}
      />
    </>
  );
}

function AddKey({
  hasName,
  isDisabled,
  onAsk,
}: {
  hasName: boolean;
  isDisabled: boolean;
  onAsk: () => void;
}) {
  const t = useWords();
  const common = {
    icon: <Plus aria-hidden className="h-4 w-4" />,
    ...{ label: t("add"), isDisabled, onClick: onAsk },
    ...{ size: "sm" as const, variant: "secondary" as const },
  };
  return hasName ? <Button {...common} /> : <StudioIconButton {...common} />;
}

function WhereFrom({
  isAdding,
  isOpen,
  onClose,
  onPick,
}: {
  isAdding: boolean;
  isOpen: boolean;
  onClose: () => void;
  onPick: (picked: Picked) => void;
}) {
  const t = useWords();
  const onOpenChange = (open: boolean) => (open ? null : onClose());
  return (
    <Dialog
      aria-label={t("add")}
      isOpen={isOpen}
      onOpenChange={onOpenChange}
      purpose="info"
      width={420}
    >
      <Layout
        header={<DialogHeader title={t("add")} onOpenChange={onOpenChange} />}
        content={
          <LayoutContent>
            <div className="flex flex-col gap-3">
              {/* Closed, it would still put what can't be used here behind the
                  warning sign. */}
              {isOpen && <AddPhotos isDisabled={isAdding} onPick={onPick} />}
              <CameraConnection />
              <Text type="supporting">{t("add.copies")}</Text>
            </div>
          </LayoutContent>
        }
      />
    </Dialog>
  );
}
