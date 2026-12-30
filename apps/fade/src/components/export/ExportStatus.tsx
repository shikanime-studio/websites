import { Text } from "@astryxdesign/core/Text";
import { useAtomValue } from "@effect/atom-react";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { useWhy } from "../../hooks/useWhy";
import { exportAtom } from "../../lib/export/export-atoms";
import { ExportedText } from "./ExportedText";
import { ExportingStatus } from "./ExportingStatus";

/** What became of the photos that were saved here. */
export function ExportStatus() {
  const why = useWhy();
  const result = useAtomValue(exportAtom);
  if (result.waiting) return <ExportingStatus />;
  return AsyncResult.match(result, {
    onInitial: () => null,
    onSuccess: ({ value }) =>
      value && (
        <ExportedText
          exported={value}
          one="export.saved"
          many="export.savedMany"
        />
      ),
    onFailure: ({ cause }) => <Text>{why(cause)}</Text>,
  });
}
