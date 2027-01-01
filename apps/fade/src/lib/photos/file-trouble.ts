import type { Shortfall } from "@shikanime-studio/images";
import type { MessageKey } from "../../i18n/messages";
import type { FileItem } from "./fs";
import { UnreadablePhoto } from "@shikanime-studio/images";
import { isRawType } from "@shikanime-studio/images/preview";
import { PhotoReader } from "@shikanime-studio/images/reader";
import { Cause, Effect } from "effect";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { family, make, setIdleTTL } from "effect/reactivity/Atom";
import { PAGE_POLICY } from "../config";
import { isPhoto, isUnreadRaw } from "./fs";
import { hasNoGpuAtom } from "./gallery-atoms";
import { openedTroubleAtom } from "./loaded-photo-atom";
import { madeThumbnailAtom } from "./photo-atoms";
import { engineRuntime } from "./photo-engine";

/**
 * What is wrong with a photo, which its warning sign tells. `camera`: of a
 * camera whose files Fade can't read. `unreadable`: damaged, or of a kind that
 * this browser can't open. The others are of RAW photos that show with less
 * than they hold.
 */
export type FileTrouble = Shortfall | "camera" | "unreadable";

interface TroubleKeys {
  readonly label: MessageKey;
  readonly what: MessageKey;
  readonly help: MessageKey;
}

/** The words for each, with the name of the file as `name`. */
export const troubleKeys: Readonly<Record<FileTrouble, TroubleKeys>> = {
  camera: {
    label: "problem.make",
    what: "file.camera",
    help: "file.camera.help",
  },
  unreadable: {
    label: "problem.unreadable",
    what: "file.unreadable",
    help: "file.unreadable.help",
  },
  damaged: { label: "problem.damaged", what: "raw.damaged", help: "raw.help" },
  unknown: { label: "problem.unknown", what: "raw.unknown", help: "raw.help" },
  large: { label: "problem.large", what: "raw.large", help: "raw.help" },
  lens: { label: "problem.lens", what: "raw.lens", help: "raw.lens.help" },
};

/** What the start of a RAW file tells, once its thumbnail is there. */
const checkedShortfallAtom = family((item: FileItem) =>
  engineRuntime
    .atom((get) =>
      Effect.gen(function* () {
        if (!isRawType(item.mimeType)) return null;
        yield* Effect.exit(get.result(madeThumbnailAtom(item)));
        const reader = yield* PhotoReader;
        const file = yield* item.read;
        return yield* reader.shortfall({ file, mimeType: item.mimeType });
      }),
    )
    .pipe(setIdleTTL(PAGE_POLICY.kept.thumbnails)),
);

/** Only of what was read: a drive that is away says nothing of its photos. */
const isUnreadable = <A, E>(made: AsyncResult.AsyncResult<A, E>): boolean =>
  AsyncResult.isFailure(made) &&
  Cause.squash(made.cause) instanceof UnreadablePhoto;

/** What is known of a RAW photo. */
export interface RawSigns {
  /** What came of opening it. */
  readonly opened: Shortfall | "unreadable" | null;
  /** What the start of its file tells. */
  readonly checked: Shortfall | "unreadable" | null;
  /** Whether the JPEG in it can't be shown. */
  readonly isPreviewLost: boolean;
  /** Without a GPU, nothing shows but that JPEG. */
  readonly hasNoGpu: boolean;
}

/** Without its JPEG, a photo still shows if its sensor data can be used. */
export const rawTrouble = ({
  opened,
  checked,
  isPreviewLost,
  hasNoGpu,
}: RawSigns): FileTrouble | null => {
  if (opened) return opened;
  return isPreviewLost && (checked || hasNoGpu) ? "unreadable" : checked;
};

/** What is wrong with a photo, as far as it is known by now. */
export const fileTroubleAtom = family((item: FileItem) =>
  make((get): FileTrouble | null => {
    if (!isPhoto(item)) return null;
    const isPreviewLost = isUnreadable(get(madeThumbnailAtom(item)));
    if (isRawType(item.mimeType)) {
      const checked = get(checkedShortfallAtom(item));
      return rawTrouble({
        opened: get(openedTroubleAtom(item.key)),
        checked: isUnreadable(checked)
          ? "unreadable"
          : AsyncResult.getOrElse(checked, () => null),
        ...{ isPreviewLost, hasNoGpu: get(hasNoGpuAtom) },
      });
    }
    if (!isPreviewLost) return null;
    return isUnreadRaw(item) ? "camera" : "unreadable";
  }),
);
