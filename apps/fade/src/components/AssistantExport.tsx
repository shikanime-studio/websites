import type { ExportRequest } from "../lib/assistant-export-atoms";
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
import {
  allowExportAtom,
  askToExportAtom,
} from "../lib/assistant-export-atoms";
import { Extensions } from "../lib/export";

/** As many names as fit in the dialog. */
const MostNames = 8;

const photos = (count: number) =>
  `${count} ${count === 1 ? "photo" : "photos"}`;

const titleOf = ({ by, items }: ExportRequest) =>
  `${by} wants to save ${photos(items.length)}`;

type Outcome = { readonly saved: number; readonly failed: number } | null;

const outcomeOf = (result: AsyncResult.AsyncResult<Outcome, unknown>) =>
  AsyncResult.match(result, {
    onInitial: () => null,
    onFailure: () => "The photos could not be saved.",
    // The user closed the picker, and may still choose.
    onSuccess: ({ value }) =>
      value &&
      (value.failed === 0
        ? `Saved ${photos(value.saved)}.`
        : `Saved ${photos(value.saved)}. ${photos(value.failed)} could not be saved.`),
  });

/** Asks the user whether an assistant may save files, each time it wants to. */
export function AssistantExport() {
  const [request, setRequest] = useAtom(askToExportAtom);
  return (
    <ClientOnly fallback={null}>
      <Dialog
        aria-label={request ? titleOf(request) : ""}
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
  const { items, options } = request;
  const [result, allow] = useAtom(allowExportAtom);
  // The atom still holds how the last request ended.
  const [isStarted, setIsStarted] = useState(false);
  const outcome = isStarted && !result.waiting ? outcomeOf(result) : null;
  const names = items.slice(0, MostNames).map(({ handle }) => handle.name);
  const more = items.length - names.length;

  return (
    <Layout
      header={
        <DialogHeader
          title={titleOf(request)}
          onOpenChange={(open) => (open ? null : onClose())}
        />
      }
      content={
        <LayoutContent>
          <div className="flex flex-col gap-4">
            <Text>
              {items.length === 1
                ? "You choose where the file goes."
                : "You choose the folder. No file that is in it is replaced."}
            </Text>
            <ul className="text-secondary m-0 list-none p-0 text-sm">
              {names.map((name) => (
                <li key={name} className="truncate">
                  {name}
                </li>
              ))}
              {more > 0 && <li>{`and ${more} more`}</li>}
            </ul>
            <Text type="label">
              {`${Extensions[options.type].toUpperCase()}, ${
                options.longEdge
                  ? `${options.longEdge} pixels on the longest side`
                  : "full size"
              }`}
            </Text>
            <div role="status">{outcome && <Text>{outcome}</Text>}</div>
          </div>
        </LayoutContent>
      }
      footer={
        <LayoutFooter>
          {outcome ? (
            <Button label="Done" onClick={onClose} variant="primary" />
          ) : (
            <div className="flex gap-2">
              <Button
                isLoading={isStarted && result.waiting}
                label="Save"
                onClick={() => {
                  setIsStarted(true);
                  allow(request);
                }}
                variant="primary"
              />
              <Button
                label="Don't save"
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
