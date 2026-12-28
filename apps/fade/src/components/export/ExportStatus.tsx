import { Text } from "@astryxdesign/core/Text";
import { useAtomValue } from "@effect/atom-react";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { useWords } from "../../i18n/messages";
import { exportAtom } from "../../lib/export/export-atoms";
import { failureOf } from "../../lib/export/failures";
import { ExportedText } from "./ExportedText";
import { ExportingStatus } from "./ExportingStatus";

/** What became of the photos that were saved here. */
export function ExportStatus() {
  const t = useWords();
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
    onFailure: ({ cause }) => <Text>{t(failureOf(cause))}</Text>,
  });
}
