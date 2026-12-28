import type { LucideIcon } from "lucide-react";
import type { PreviewKind } from "../../media-type";
import {
  File,
  FileArchive,
  FileAudio,
  FileCode,
  FileImage,
  FileQuestion,
  FileText,
  FileVideo,
} from "lucide-react";
import { kindOf } from "../../media-type";

const Icons: Readonly<Record<PreviewKind, LucideIcon>> = {
  image: FileImage,
  raw: FileImage,
  video: FileVideo,
  audio: FileAudio,
  pdf: FileText,
  text: FileText,
  other: File,
};

const Code = /html|css|javascript|json|xml|yaml|toml/;
const Archive = /zip|rar|tar|7z|compressed/;

function iconOf(type: string | undefined): LucideIcon {
  if (!type) return FileQuestion;
  const kind = kindOf(type);
  if (kind === "text" && Code.test(type)) return FileCode;
  if (kind === "other" && Archive.test(type)) return FileArchive;
  return Icons[kind];
}

interface FileIconProps {
  type?: string | undefined;
  className?: string;
}

/** Stands for a file that is not shown itself. */
export function FileIcon({ type, className }: FileIconProps) {
  const Icon = iconOf(type);
  // eslint-disable-next-line react-hooks/static-components -- one of a fixed set
  return <Icon aria-hidden className={className} />;
}
