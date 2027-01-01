import type { OffReason } from "@shikanime-studio/design";
import type { LucideIcon } from "lucide-react";
import type { Picked } from "../../lib/projects/project-atoms";
import { useAtomValue } from "@effect/atom-react";
import {
  formattingTag,
  useLanguage,
  useStudioWords,
} from "@shikanime-studio/design/i18n";
import { useConnection } from "@shikanime-studio/foundation/attention/connection";
import { Effect } from "effect";
import {
  Camera,
  Cloud,
  FolderOpen,
  ImagePlus,
  MonitorSmartphone,
} from "lucide-react";
import { useState } from "react";
import { useWords } from "../../i18n/messages";
import { lackAtom } from "../../lib/compatibility/compatibility-atoms";
import { isDriveConnectedAtom } from "../../lib/drive/drive-atoms";
import { shootName } from "../../lib/projects/shoot-name";
import { useCameraOff } from "../camera/useCameraOff";
import { usePhotoPicker } from "./usePhotoPicker";

/** One place that photos can come from. */
interface PhotoSource {
  readonly id: "folder" | "photos" | "drive" | "device" | "camera";
  readonly label: string;
  readonly icon: LucideIcon;
  /** Why it can't be used now, if so. */
  readonly off?: string | undefined;
  readonly pick: () => void;
}

type Browser = "devices" | "drive";

/** A shoot that begins: a camera brings its photos once there is a project. */
const fromCamera = (name: string): Picked => ({
  ...{ name, count: 0 },
  ...{ additions: Effect.succeed([]), from: "camera" },
});

const labelOf = (reason: OffReason | undefined) => reason?.label;

/** Where the photos of a new project can come from, and the one that is open. */
export function useSources(onPick: (picked: Picked) => void) {
  const t = useWords();
  const words = useStudioWords();
  const tag = formattingTag[useLanguage()];
  const { pickFolder, pickPhotos, pickDrive } = usePhotoPicker(onPick);
  const isConnected = useAtomValue(isDriveConnectedAtom);
  const noFolders = useAtomValue(lackAtom("folders"));
  const noCopies = useAtomValue(lackAtom("copies"));
  const offline = useConnection();
  const cameraOff = useCameraOff();
  const [browser, setBrowser] = useState<Browser | null>(null);
  const sources: readonly PhotoSource[] = [
    {
      ...{ id: "folder", label: t("new.folder"), icon: FolderOpen },
      off: noFolders ? words.unsupported : undefined,
      pick: () => void pickFolder(),
    },
    {
      ...{ id: "photos", label: t("new.photos"), icon: ImagePlus },
      off: noCopies ? words.unsupported : undefined,
      pick: () => void pickPhotos(),
    },
    ...(isConnected
      ? [
          {
            ...{ id: "drive" as const, label: t("new.drive"), icon: Cloud },
            off: labelOf(offline),
            pick: () => setBrowser("drive"),
          },
        ]
      : []),
    {
      ...{ id: "device", label: t("new.device"), icon: MonitorSmartphone },
      off: labelOf(offline),
      pick: () => setBrowser("devices"),
    },
    {
      ...{ id: "camera", label: t("new.camera"), icon: Camera },
      off: labelOf(cameraOff),
      pick: () => onPick(fromCamera(shootName(new Date(), tag))),
    },
  ];
  return { sources, browser, pickDrive, close: () => setBrowser(null) };
}
