import { StudioIconButton } from "@shikanime-studio/design";
import { X } from "lucide-react";
import { useDetails } from "../../hooks/library/useDetails";
import { useIsPhone } from "../../hooks/useIsPhone";
import { useWords } from "../../i18n/messages";
import { ToolPanel } from "../workspace/ToolPanel";
import { ToolSheet } from "../workspace/ToolSheet";

/** What is known of the photo and its project, once someone asks for it. */
export function LibraryDetails() {
  const { isOpen, close } = useDetails();
  const isPhone = useIsPhone();
  if (!isOpen) return null;
  return isPhone ? (
    <ToolSheet workspace="library" onClose={close} />
  ) : (
    <DetailsPanel onClose={close} />
  );
}

function DetailsPanel({ onClose }: { onClose: () => void }) {
  const t = useWords();
  return (
    <section
      aria-label={t("details")}
      className="bg-surface border-border flex min-h-0 w-72 flex-1 flex-col self-end border-l"
    >
      <header className="border-border flex shrink-0 items-center justify-between border-b py-1 pr-1 pl-3">
        <span className="studio-label">{t("details")}</span>
        <StudioIconButton
          icon={<X aria-hidden className="h-4 w-4" />}
          label={t("details.close")}
          onClick={onClose}
          size="sm"
          variant="ghost"
        />
      </header>
      <div className="scrollbar-thin min-h-0 flex-1 overflow-y-auto">
        <ToolPanel place="library" />
      </div>
    </section>
  );
}
