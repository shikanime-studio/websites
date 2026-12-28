import type { PreviewFile } from "./file-source";

/** What a viewer is given to show. */
export interface ViewerProps {
  readonly file: PreviewFile;
  /** Its media type, where that is known. */
  readonly type: string | undefined;
}
