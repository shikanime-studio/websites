import type { FillHurdle } from "../../lib/fill/fill-atoms";
import { Button } from "@astryxdesign/core/Button";
import { TextInput } from "@astryxdesign/core/TextInput";
import { useAtom, useAtomSet, useAtomValue } from "@effect/atom-react";
import { Interrupt } from "effect/reactivity/Atom";
import { Square } from "lucide-react";
import { useId, useState } from "react";
import { useWords } from "../../i18n/messages";
import { fillAtom, fillModelAtom } from "../../lib/fill/fill-atoms";
import { LayerIcons } from "../../lib/icons";
import { FillModel } from "./FillModel";
import { FillStatus } from "./FillStatus";

const Icon = LayerIcons.aifill;

/** Says what should be in the painted part, and has it made. */
export function FillForm({
  layer,
  hurdle,
}: {
  layer: string;
  /** What is in the way of filling it. */
  hurdle: FillHurdle | null;
}) {
  const t = useWords();
  const [text, setText] = useState("");
  const [result, fill] = useAtom(fillAtom);
  const model = useAtomValue(fillModelAtom);
  const status = useId();
  const isWorking = result.waiting;
  const canFill = hurdle === null && model !== null && !isWorking;
  return (
    <form
      className="flex flex-col gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        if (canFill) fill({ layer, text, model });
      }}
    >
      <TextInput
        label={t("fill.wanted")}
        onChange={setText}
        placeholder={t("fill.example")}
        size="sm"
        value={text}
        width="100%"
      />
      <FillModel />
      <div>
        {isWorking ? (
          <StopKey />
        ) : (
          <FillKey isDisabled={!canFill} describedBy={status} />
        )}
      </div>
      <FillStatus id={status} hurdle={hurdle} layer={layer} />
    </form>
  );
}

function StopKey() {
  const t = useWords();
  const fill = useAtomSet(fillAtom);
  return (
    <Button
      icon={<Square aria-hidden className="h-4 w-4" />}
      label={t("ask.stop")}
      onClick={() => fill(Interrupt)}
      size="sm"
      variant="secondary"
    />
  );
}

function FillKey({
  isDisabled,
  describedBy,
}: {
  isDisabled: boolean;
  /** The id of what says why, or how far it is. */
  describedBy: string;
}) {
  const t = useWords();
  return (
    <Button
      aria-describedby={describedBy}
      icon={<Icon aria-hidden className="h-4 w-4" />}
      isDisabled={isDisabled}
      label={t("fill.do")}
      size="sm"
      type="submit"
      variant="primary"
    />
  );
}
