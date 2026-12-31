import type { Why } from "../../hooks/useWhy";
import type { Say } from "../../i18n/messages";
import type { ExportRequest } from "../../lib/assistant/assistant-export-atoms";
import type { Failure } from "../../lib/failures";
import {
  Button,
  DialogHeader,
  Layout,
  LayoutContent,
  LayoutFooter,
  Text,
} from "@astryxdesign/core";
import { useAtom } from "@effect/atom-react";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { useState } from "react";
import { useWhy } from "../../hooks/useWhy";
import { useWords } from "../../i18n/messages";
import { allowExportAtom } from "../../lib/assistant/assistant-export-atoms";
import { exporterOf } from "../../lib/export/exporters";

/** As many names as fit in the dialog. */
const MostNames = 8;

type Outcome = { readonly saved: number; readonly failed: number } | null;

const outcomeOf = (
  result: AsyncResult.AsyncResult<Outcome, Failure>,
  t: Say,
  why: Why,
) =>
  AsyncResult.match(result, {
    onInitial: () => null,
    onFailure: ({ cause }) => why(cause, t("allow.failed")),
    // The user closed the picker, and may still choose.
    onSuccess: ({ value }) =>
      value &&
      (value.failed === 0
        ? t("allow.saved", { count: value.saved })
        : t("allow.savedSome", { count: value.saved, failed: value.failed })),
  });

interface AskToExportProps {
  title: string;
  request: ExportRequest;
  onClose: () => void;
}

/** Which photos an assistant wants to save, and whether it may. */
export function AskToExport({ title, request, onClose }: AskToExportProps) {
  const t = useWords();
  const why = useWhy();
  const [result, allow] = useAtom(allowExportAtom);
  // The atom still holds how the last request ended.
  const [isStarted, setIsStarted] = useState(false);
  const outcome =
    isStarted && !result.waiting ? outcomeOf(result, t, why) : null;
  const save = () => {
    setIsStarted(true);
    allow(request);
  };
  return (
    <Layout
      header={
        <DialogHeader
          title={title}
          onOpenChange={(open) => (open ? null : onClose())}
        />
      }
      content={
        <LayoutContent>
          <div className="flex flex-col gap-4">
            <WhatIsSaved request={request} />
            <div role="status">{outcome && <Text>{outcome}</Text>}</div>
          </div>
        </LayoutContent>
      }
      footer={
        <LayoutFooter>
          {outcome ? (
            <Button
              label={t("fade.done")}
              onClick={onClose}
              variant="primary"
            />
          ) : (
            <SaveOrNot
              isSaving={isStarted && result.waiting}
              onClose={onClose}
              onSave={save}
            />
          )}
        </LayoutFooter>
      }
    />
  );
}

/** Which photos, and as what. */
function WhatIsSaved({
  request: { items, options },
}: Pick<AskToExportProps, "request">) {
  const t = useWords();
  const names = items.slice(0, MostNames).map(({ name }) => name);
  const more = items.length - names.length;
  const format = exporterOf(options.type).name;
  return (
    <>
      <Text>{t(items.length === 1 ? "allow.one" : "allow.many")}</Text>
      <ul className="text-secondary m-0 list-none p-0 text-sm">
        {names.map((name) => (
          <li key={name} className="truncate">
            {name}
          </li>
        ))}
        {more > 0 && <li>{t("allow.more", { count: more })}</li>}
      </ul>
      <Text type="label">
        {options.longEdge
          ? t("allow.longest", { format, size: options.longEdge })
          : t("allow.fullSize", { format })}
      </Text>
    </>
  );
}

function SaveOrNot({
  isSaving,
  onClose,
  onSave,
}: {
  isSaving: boolean;
  onClose: () => void;
  onSave: () => void;
}) {
  const t = useWords();
  return (
    <div className="flex gap-2">
      <Button
        isLoading={isSaving}
        label={t("allow.save")}
        onClick={onSave}
        variant="primary"
      />
      <Button label={t("allow.dont")} onClick={onClose} variant="secondary" />
    </div>
  );
}
