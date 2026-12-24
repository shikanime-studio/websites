import { FileIcon } from "./FileIcon";

export function UnsupportedFile({
  mimeType,
}: {
  mimeType: string | undefined;
}) {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-4 opacity-50">
      <FileIcon type={mimeType} className="h-32 w-32 opacity-30" />
      <p className="m-0 text-xl font-medium">
        Preview not available for this file type
      </p>
    </div>
  );
}
