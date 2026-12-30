import type { Why } from "../../hooks/useWhy";
import type { Say } from "../../i18n/messages";
import type { ExportRequest } from "../../lib/assistant/assistant-export-atoms";
import type { Failure } from "../../lib/failures";
import {
  Button,
  Dialog,
  DialogHeader,
  Layout,
  LayoutContent,
  LayoutFooter,
  Text,
} from "@astryxdesign/core";
import { useAtom } from "@effect/atom-react";
import { ClientOnly } from "@tanstack/react-router";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { useState } from "react";
import { useWhy } from "../../hooks/useWhy";
import { useWords } from "../../i18n/messages";
import {
  allowExportAtom,
  askToExportAtom,
} from "../../lib/assistant/assistant-export-atoms";
import { exporterOf } from "../../lib/export/exporters";

/** As many names as fit in the dialog. */
const MostNames = 8;

const titleOf = ({ by, items }: ExportRequest, t: Say) =>
  t("allow.title", { name: by, count: items.length });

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

/** Asks the user whether an assistant may save files, each time it wants to. */
export function AssistantExport() {
  const t = useWords();
  const [request, setRequest] = useAtom(askToExportAtom);
  return (
    <ClientOnly fallback={null}>
      <Dialog
        aria-label={request ? titleOf(request, t) : ""}
        isOpen={request !== null}
        onOpenChange={(open) => (open ? null : setRequest(null))}
      >
        {request && (
          <AskToExport onClose={() => setRequest(null)} request={request} />
        )}
      </Dialog>
    </ClientOnly>
  );
}

interface AskToExportProps {
  request: ExportRequest;
  onClose: () => void;
}

function AskToExport({ request, onClose }: AskToExportProps) {
  const t = useWords();
  const why = useWhy();
  const { items, options } = request;
  const [result, allow] = useAtom(allowExportAtom);
  // The atom still holds how the last request ended.
  const [isStarted, setIsStarted] = useState(false);
  const outcome =
    isStarted && !result.waiting ? outcomeOf(result, t, why) : null;
  const names = items.slice(0, MostNames).map(({ name }) => name);
  const more = items.length - names.length;
  const format = exporterOf(options.type).name;

  return (
    <Layout
      header={
        <DialogHeader
          title={titleOf(request, t)}
          onOpenChange={(open) => (open ? null : onClose())}
        />
      }
      content={
        <LayoutContent>
          <div className="flex flex-col gap-4">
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
            <div className="flex gap-2">
              <Button
                isLoading={isStarted && result.waiting}
                label={t("allow.save")}
                onClick={() => {
                  setIsStarted(true);
                  allow(request);
                }}
                variant="primary"
              />
              <Button
                label={t("allow.dont")}
                onClick={onClose}
                variant="secondary"
              />
            </div>
          )}
        </LayoutFooter>
      }
    />
  );
}
