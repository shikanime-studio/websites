import type { Say } from "../../i18n/messages";
import type { ExportRequest } from "../../lib/assistant/assistant-export-atoms";
import { Dialog } from "@astryxdesign/core";
import { useAtom } from "@effect/atom-react";
import { ClientOnly } from "@tanstack/react-router";
import { useWords } from "../../i18n/messages";
import { askToExportAtom } from "../../lib/assistant/assistant-export-atoms";
import { AskToExport } from "./AskToExport";

const titleOf = ({ by, items }: ExportRequest, t: Say) =>
  t("allow.title", { name: by, count: items.length });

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
          <AskToExport
            onClose={() => setRequest(null)}
            request={request}
            title={titleOf(request, t)}
          />
        )}
      </Dialog>
    </ClientOnly>
  );
}
