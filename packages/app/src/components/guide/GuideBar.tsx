import { BottomSheet } from "@astryxdesign/core/BottomSheet";
import { ListIcon } from "@shikanime-studio/design";
import { useStudioWords } from "@shikanime-studio/design/i18n";
import { useState } from "react";
import { labelOf } from "../../guide/guide";
import { WhatsNewPath } from "../../whats-new/change";
import { GuideList } from "./GuideList";

/** Where there is no room for the list: the page on screen, and all others. */
export function GuideBar({
  path,
  onOpen,
}: {
  path: string;
  onOpen: (href: string) => void;
}) {
  const words = useStudioWords();
  const [isOpen, setIsOpen] = useState(false);
  return (
    <div className="studio-guide__bar">
      <button
        aria-expanded={isOpen}
        aria-haspopup="dialog"
        className="studio-guide__key"
        onClick={() => setIsOpen(true)}
        type="button"
      >
        <ListIcon />
        <span className="studio-guide__name">{words.guidePages}</span>
        <span className="studio-guide__now">
          {path === WhatsNewPath ? words.whatsNew : labelOf(path)}
        </span>
      </button>
      <BottomSheet
        height="tall"
        isOpen={isOpen}
        label={words.guidePages}
        onOpenChange={setIsOpen}
      >
        <GuideList
          path={path}
          onOpen={(href) => {
            setIsOpen(false);
            onOpen(href);
          }}
        />
      </BottomSheet>
    </div>
  );
}
