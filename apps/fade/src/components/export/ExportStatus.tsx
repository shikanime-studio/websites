import { Text } from "@astryxdesign/core/Text";
import { useAtomValue } from "@effect/atom-react";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { useWhy } from "../../hooks/useWhy";
import { exportAtom } from "../../lib/export/export-atoms";
import { sendLinkAtom } from "../../lib/export/send-link";
import { ExportedText } from "./ExportedText";
import { ExportingStatus } from "./ExportingStatus";

/** What became of the photos that were saved here. */
export function ExportStatus() {
  const why = useWhy();
  const result = useAtomValue(exportAtom);
  const isSending = useAtomValue(sendLinkAtom).waiting;
  if (result.waiting || isSending) return <ExportingStatus />;
  return AsyncResult.match(result, {
    onInitial: () => null,
    onSuccess: ({ value }) => {
      if (!value) return null;
      const text = <ExportedText exported={value} words="export.saved" />;
      // Who sees the page saw where it went. Others have to hear that it did.
      return value.failed > 0 ? text : <span className="sr-only">{text}</span>;
    },
    onFailure: ({ cause }) => <Text>{why(cause)}</Text>,
  });
}
