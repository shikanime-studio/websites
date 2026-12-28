import type { ComponentType } from "react";
import type { PreviewKind } from "./media-type";
import type { ViewerProps } from "./viewer-props";
import { AudioViewer } from "./components/viewers/AudioViewer";
import { ImageViewer } from "./components/viewers/ImageViewer";
import { PdfViewer } from "./components/viewers/PdfViewer";
import { TextViewer } from "./components/viewers/TextViewer";
import { VideoViewer } from "./components/viewers/VideoViewer";
import { kindOf } from "./media-type";

/** Shows files of some types. */
export interface Viewer {
  readonly id: string;
  readonly shows: (type: string | undefined) => boolean;
  readonly Show: ComponentType<ViewerProps>;
}

export const viewerOf = (
  viewers: readonly Viewer[],
  type: string | undefined,
): Viewer | undefined => viewers.find((viewer) => viewer.shows(type));

const isOf =
  (...kinds: readonly PreviewKind[]): Viewer["shows"] =>
  (type) =>
    kinds.includes(kindOf(type));

export const imageViewer: Viewer = {
  id: "image",
  shows: isOf("image", "raw"),
  Show: ImageViewer,
};

export const videoViewer: Viewer = {
  id: "video",
  shows: isOf("video"),
  Show: VideoViewer,
};

export const audioViewer: Viewer = {
  id: "audio",
  shows: isOf("audio"),
  Show: AudioViewer,
};

export const pdfViewer: Viewer = {
  id: "pdf",
  shows: isOf("pdf"),
  Show: PdfViewer,
};

export const textViewer: Viewer = {
  id: "text",
  shows: isOf("text"),
  Show: TextViewer,
};

/** Those that every app has. */
export const ownViewers: readonly Viewer[] = [
  imageViewer,
  videoViewer,
  audioViewer,
  pdfViewer,
  textViewer,
];
