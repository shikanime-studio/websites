import type { Blanks } from "@shikanime-studio/design/i18n";
import type { MessageKey } from "../../i18n/messages";
import { NoGpu, OutOfGpuMemory } from "@shikanime-studio/images";

/** The words for why a photo shows without its edits. */
export function whyPlain(error: unknown): readonly [MessageKey, Blanks?] {
  // Why there is none stands with what helps, in the compatibility settings.
  if (error instanceof NoGpu) return ["noEdits.gpu"];
  if (error instanceof OutOfGpuMemory) return ["noEdits.memory"];
  const said = error instanceof Error ? error.message.trim() : "";
  return said ? ["noEdits.said", { said }] : ["noEdits.draw"];
}
