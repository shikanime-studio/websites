import type { ReactNode } from "react";
import type { Drawing } from "../../lib/photos/photo-atoms";
import type { ScopeId } from "../../lib/scopes/scopes";
import { useAtomValue } from "@effect/atom-react";
import { StudioLoading } from "@shikanime-studio/design";
import { useWords } from "../../i18n/messages";
import {
  hasNoGpuAtom,
  selectedDrawingAtom,
} from "../../lib/photos/gallery-atoms";
import { Histogram } from "./Histogram";
import { Vectorscope } from "./Vectorscope";
import { Waveform } from "./Waveform";

/** What a scope shows of a drawing, or nothing before it has been counted. */
function pictureOf(id: ScopeId, { histogram, scopes }: Drawing): ReactNode {
  switch (id) {
    case "histogram":
      return histogram && <Histogram histogram={histogram} />;
    case "waveform":
    case "parade":
      return scopes?.waveform && <Waveform isParade={id === "parade"} />;
    case "vectorscope":
      return scopes?.vectorscope && <Vectorscope />;
  }
}

/** The colors of the photo as edited, in one way. */
export function ScopeView({ id }: { id: ScopeId }) {
  const t = useWords();
  const drawing = useAtomValue(selectedDrawingAtom);
  const hasNoGpu = useAtomValue(hasNoGpuAtom);
  return (
    <div
      // A circle needs more height than a strip.
      className={`relative min-h-0 overflow-hidden bg-black ${id === "vectorscope" ? "flex-2" : "flex-1"}`}
    >
      {(drawing && pictureOf(id, drawing)) ??
        (!hasNoGpu && (
          <StudioLoading label={t("scope.loading")} shade="onMedia" />
        ))}
    </div>
  );
}
