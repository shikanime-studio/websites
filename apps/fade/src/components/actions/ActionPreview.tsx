import type { OwnAction } from "../../lib/actions/own-actions";
import type { Planned } from "../../lib/actions/run-action";
import { Button } from "@astryxdesign/core/Button";
import { Dialog, DialogHeader } from "@astryxdesign/core/Dialog";
import { Layout, LayoutContent, LayoutFooter } from "@astryxdesign/core/Layout";
import {
  SegmentedControl,
  SegmentedControlItem,
} from "@astryxdesign/core/SegmentedControl";
import { Text } from "@astryxdesign/core/Text";
import { useAtomValue } from "@effect/atom-react";
import { StudioLoading } from "@shikanime-studio/design";
import { isFailure, isSuccess } from "effect/reactivity/AsyncResult";
import { useState } from "react";
import { useCarryOut } from "../../hooks/actions/useCarryOut";
import { useWords } from "../../i18n/messages";
import { planActionAtom } from "../../lib/actions/run-action";
import { PlannedRow } from "./PlannedRow";

interface ActionPreviewProps {
  /** Nothing while none is started. */
  action: OwnAction | null;
  onClose: () => void;
}

/** Shows what was planned for the photos, before any is changed. */
export function ActionPreview({ action, onClose }: ActionPreviewProps) {
  const name = action?.declaration.label ?? "";
  return (
    <Dialog
      aria-label={name}
      isOpen={action !== null}
      width={960}
      onOpenChange={(open) => (open ? null : onClose())}
    >
      {action && <Preview name={name} onClose={onClose} />}
    </Dialog>
  );
}

interface PreviewProps {
  name: string;
  onClose: () => void;
}

function Preview({ name, onClose }: PreviewProps) {
  const planned = usePlan();
  const [side, setSide] = useState("after");
  return (
    <Layout
      header={<DialogHeader title={name} onOpenChange={() => onClose()} />}
      content={
        <LayoutContent>
          <div className="flex h-46 flex-col justify-center">
            <Row planned={planned} name={name} isAfter={side === "after"} />
          </div>
        </LayoutContent>
      }
      footer={
        <LayoutFooter>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <SideChoice side={side} onChange={setSide} />
            <Decide planned={planned} name={name} onClose={onClose} />
          </div>
        </LayoutFooter>
      }
    />
  );
}

/** What is planned, `null` until it is known, or that it can't be. */
type Plan = readonly Planned[] | "failed" | null;

function usePlan(): Plan {
  const result = useAtomValue(planActionAtom);
  if (result.waiting) return null;
  if (isFailure(result)) return "failed";
  return isSuccess(result) ? result.value : null;
}

interface RowProps {
  planned: Plan;
  name: string;
  isAfter: boolean;
}

function Row({ planned, name, isAfter }: RowProps) {
  const t = useWords();
  if (planned === null) return <StudioLoading label={t("actions.asking")} />;
  if (planned === "failed") {
    return <Text role="alert">{t("actions.failed", { name })}</Text>;
  }
  return <PlannedRow planned={planned} isAfter={isAfter} />;
}

interface SideChoiceProps {
  side: string;
  onChange: (side: string) => void;
}

function SideChoice({ side, onChange }: SideChoiceProps) {
  const t = useWords();
  return (
    <SegmentedControl
      label={t("actions.side")}
      size="sm"
      value={side}
      onChange={onChange}
    >
      <SegmentedControlItem value="before" label={t("plugins.before")} />
      <SegmentedControlItem value="after" label={t("plugins.after")} />
    </SegmentedControl>
  );
}

interface DecideProps {
  planned: Plan;
  name: string;
  onClose: () => void;
}

function Decide({ planned, name, onClose }: DecideProps) {
  const t = useWords();
  const { carryOut, isChanging } = useCarryOut(name);
  const photos = Array.isArray(planned) ? planned : [];
  const count = photos.filter(({ moves }) => moves.length > 0).length;
  const label = () => {
    if (planned === null) return t("actions.change");
    if (count === 0) return t("actions.nothing");
    return t(count === 1 ? "actions.changeOne" : "actions.changeMany", {
      count,
    });
  };
  return (
    <div className="ml-auto flex gap-2">
      <Button
        label={t("market.cancel")}
        variant="secondary"
        onClick={onClose}
      />
      <Button
        isDisabled={count === 0}
        isLoading={isChanging}
        label={label()}
        variant="primary"
        onClick={async () => {
          await carryOut(photos);
          onClose();
        }}
      />
    </div>
  );
}
