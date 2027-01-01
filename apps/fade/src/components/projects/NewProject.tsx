import type { Picked } from "../../lib/projects/project-atoms";
import { DropdownMenu } from "@astryxdesign/core/DropdownMenu";
import { Plus } from "lucide-react";
import { useSources } from "../../hooks/projects/useSources";
import { useWords } from "../../i18n/messages";
import { Needing } from "../attention/Needing";
import { DeviceBrowser } from "../devices/DeviceBrowser";
import { DriveBrowser } from "../drive/DriveBrowser";

interface NewProjectProps {
  readonly isOpen: boolean;
  readonly onOpenChange: (isOpen: boolean) => void;
  readonly isMaking: boolean;
  readonly onPick: (picked: Picked) => void;
}

/** Where the photos of a new project come from. The answer makes it. */
export function NewProject({
  isOpen,
  onOpenChange,
  isMaking,
  onPick,
}: NewProjectProps) {
  const t = useWords();
  const { sources, browser, pickDrive, close } = useSources(onPick);
  const picking = { onClose: close, onPick: pickDrive };
  return (
    <>
      <Needing of="projects">
        {(off) => (
          <DropdownMenu
            alignment="end"
            button={{
              ...off,
              label: t("project.new"),
              icon: <Plus aria-hidden className="h-4 w-4" />,
              ...{ variant: "primary", isLoading: isMaking },
            }}
            hasChevron={false}
            isMenuOpen={isOpen && off.isDisabled !== true}
            items={sources.map(({ icon: Icon, off, pick, ...source }) => ({
              ...source,
              icon: <Icon aria-hidden className="h-4 w-4" />,
              ...(off !== undefined && { isDisabled: true, description: off }),
              onClick: pick,
            }))}
            menuWidth={240}
            onOpenChange={onOpenChange}
          />
        )}
      </Needing>
      <DeviceBrowser {...picking} isOpen={browser === "devices"} />
      <DriveBrowser {...picking} isOpen={browser === "drive"} />
    </>
  );
}
