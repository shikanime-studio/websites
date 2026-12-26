import { NoGpu, OutOfGpuMemory } from "@shikanime-studio/images";

/** Why a photo could not be drawn, to be read after "Edits are not shown:". */
export function reasonOf(error: unknown): string {
  if (error instanceof NoGpu) return "this browser has no WebGPU.";
  if (error instanceof OutOfGpuMemory)
    return "the photo needs more graphics memory than there is.";
  const said = error instanceof Error ? error.message.trim() : "";
  return said
    ? `the photo could not be drawn (${said}).`
    : "the photo could not be drawn.";
}
