import type { Viewer as FileViewer } from "@shikanime-studio/preview";
import type { LucideIcon } from "lucide-react";
import type { MessageKey } from "../../i18n/messages";
import type { Viewer, ViewerProps } from "./viewer-atoms";
import { useAtomSuspense } from "@effect/atom-react";
import {
  audioViewer,
  pdfViewer,
  textViewer,
  videoViewer,
} from "@shikanime-studio/preview";
import {
  FileAudio,
  FileImage,
  FileText,
  FileType,
  FileVideo,
} from "lucide-react";
import { PhotoViewer } from "../../components/photos/PhotoViewer";
import { isPhoto } from "./chosen-atoms";
import { fileAtom } from "./photo-atoms";

/** One of those that every app of the studio has, for a file of the folder. */
function fileViewer(
  viewer: FileViewer,
  title: MessageKey,
  icon: LucideIcon,
  order: number,
): Viewer {
  function Show({ fileItem }: ViewerProps) {
    const source = useAtomSuspense(fileAtom(fileItem)).value;
    if (!source) return null;
    const { name, size } = source;
    const type = fileItem.mimeType;
    return <viewer.Show file={{ name, size, type, source }} type={type} />;
  }
  const shows: Viewer["shows"] = ({ mimeType }) => viewer.shows(mimeType);
  return { id: viewer.id, title, icon, order, isAlwaysOn: false, shows, Show };
}

/** The viewers that Fade comes with. */
export const ownViewers: readonly Viewer[] = [
  {
    ...{ id: "photo", title: "viewer.photo", icon: FileImage, order: 10 },
    isAlwaysOn: true,
    shows: isPhoto,
    Show: PhotoViewer,
  },
  fileViewer(videoViewer, "viewer.video", FileVideo, 20),
  fileViewer(audioViewer, "viewer.audio", FileAudio, 30),
  fileViewer(pdfViewer, "viewer.pdf", FileType, 40),
  fileViewer(textViewer, "viewer.text", FileText, 50),
];
