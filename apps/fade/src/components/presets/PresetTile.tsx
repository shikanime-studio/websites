import type { ModuleSettings } from "@shikanime-studio/images";
import type { FileItem } from "../../lib/photos/fs";
import { usePointing } from "../../hooks/presets/usePointing";
import { PresetPicture } from "./PresetPicture";

interface PresetTileProps {
  fileItem: FileItem;
  /** Which picture it has. */
  id: string;
  name: string;
  /** What it does to the photo, or that it takes the preset away. */
  look: { modules: ModuleSettings } | "none";
  isGiven: boolean;
  /** Whether its name shows on it, and not somewhere beside it. */
  isNamed?: boolean;
  onGive: () => void;
}

/** A preset on the open photo, which a press gives to it. */
export function PresetTile({
  fileItem,
  id,
  name,
  look,
  isGiven,
  isNamed = true,
  onGive,
}: PresetTileProps) {
  const { given, handlers } = usePointing(isGiven ? "given" : look);
  return (
    <button
      type="button"
      aria-label={name}
      aria-pressed={isGiven}
      className="flex h-full w-full min-w-0 cursor-pointer touch-manipulation flex-col gap-1 border-0 bg-transparent p-0 text-left select-none"
      onClick={() => {
        // Once more would only undo how strong it was made.
        if (!isGiven) onGive();
        // After that, or the photo would be without it for a moment.
        given();
      }}
      {...handlers}
    >
      <span
        className={`block min-h-0 w-full flex-1 overflow-hidden border-2 ${
          isGiven ? "border-accent-bg" : "border-transparent"
        }`}
      >
        <PresetPicture fileItem={fileItem} id={id} />
      </span>
      {isNamed && (
        <span
          className={`block truncate text-xs leading-4 ${isGiven ? "text-primary" : "text-secondary"}`}
        >
          {name}
        </span>
      )}
    </button>
  );
}
