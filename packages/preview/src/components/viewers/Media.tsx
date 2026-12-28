import type { ReactNode } from "react";
import type { ViewerProps } from "../../viewer-props";
import { useAtomValue } from "@effect/atom-react";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { useState } from "react";
import { previewUrlAtom } from "../../preview-atoms";
import { NoPreview } from "../files/NoPreview";
import { Loading } from "./Loading";

interface MediaProps extends ViewerProps {
  readonly children: (url: string, onError: () => void) => ReactNode;
}

/** What the browser shows from an address. */
export function Media({ file, type, children }: MediaProps) {
  const result = useAtomValue(previewUrlAtom(file.source, type));
  const [failed, setFailed] = useState<string | null>(null);
  return AsyncResult.match(result, {
    onInitial: () => <Loading file={file} />,
    onFailure: () => <NoPreview type={type} />,
    onSuccess: ({ value: url }) =>
      // The browser does not know every format of a family.
      failed === url ? (
        <NoPreview type={type} />
      ) : (
        children(url, () => setFailed(url))
      ),
  });
}
