import { usePreviewWords } from "../../words";
import { FileIcon } from "./FileIcon";

export function NoPreview({ type }: { type: string | undefined }) {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-4 opacity-50">
      <FileIcon type={type} className="h-32 w-32 opacity-30" />
      <p className="m-0 text-xl font-medium">
        {usePreviewWords().none}
      </p>
    </div>
  );
}
