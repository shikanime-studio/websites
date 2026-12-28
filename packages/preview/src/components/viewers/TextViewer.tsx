import type { ViewerProps } from "../../viewer-props";
import { useAtomValue } from "@effect/atom-react";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { previewTextAtom } from "../../preview-atoms";
import { NoPreview } from "../files/NoPreview";
import { Loading } from "./Loading";

/** The start of a text, as it is written. */
export function TextViewer({ file, type }: ViewerProps) {
  const result = useAtomValue(previewTextAtom(file.source));
  return AsyncResult.match(result, {
    onInitial: () => <Loading file={file} />,
    onFailure: () => <NoPreview type={type} />,
    onSuccess: ({ value: { text, isCut } }) => (
      <pre
        aria-label={file.name}
        className="bg-surface text-primary m-0 max-h-full w-full max-w-4xl overflow-auto p-4 text-left text-sm break-words whitespace-pre-wrap"
        // A long text can be scrolled with the keyboard.
        // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex
        tabIndex={0}
      >
        {isCut ? `${text}…` : text}
      </pre>
    ),
  });
}
