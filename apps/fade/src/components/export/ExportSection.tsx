import { FileChoices } from "./FileChoices";
import { MoreChoices } from "./MoreChoices";
import { SaveAndSend } from "./SaveAndSend";

/** The whole export on a phone, which elsewhere is a panel for each part. */
export function ExportSection() {
  return (
    <div className="flex flex-col gap-4">
      <FileChoices />
      <MoreChoices />
      <SaveAndSend />
    </div>
  );
}
