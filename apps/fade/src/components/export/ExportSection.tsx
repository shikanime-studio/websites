import { WatermarkInExport } from "../watermark/WatermarkInExport";
import { FileChoices } from "./FileChoices";
import { MoreChoices } from "./MoreChoices";
import { SaveAndSend } from "./SaveAndSend";

/** How the chosen photos leave, from what the files are to where they go. */
export function ExportSection() {
  return (
    <div className="flex flex-col gap-4">
      <FileChoices />
      <WatermarkInExport />
      <MoreChoices />
      <SaveAndSend />
    </div>
  );
}
