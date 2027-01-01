import type { Card } from "@shikanime-studio/reiya-sdk/contract";
import { Dialog } from "@astryxdesign/core/Dialog";
import { StudioIconButton, useIsNarrow } from "@shikanime-studio/design";
import { X } from "lucide-react";
import { useWords } from "../../i18n/messages";
import { CardAbout } from "./CardAbout";
import { CardPictures } from "./CardPictures";

interface CardModalProps {
  card: Card;
  onClose: () => void;
}

/** A card over the page: its pictures on one side, what it is on the other. */
export function CardModal({ card, onClose }: CardModalProps) {
  const t = useWords();
  const isPhone = useIsNarrow();

  return (
    <Dialog
      aria-label={card.title}
      isOpen
      maxHeight="90vh"
      onOpenChange={onClose}
      padding={0}
      variant={isPhone ? "fullscreen" : "standard"}
      width="min(72rem, 92vw)"
    >
      <div className="bg-body relative flex h-dvh flex-col overflow-hidden md:h-auto md:max-h-[90vh] md:flex-row">
        <div className="absolute top-[max(1rem,env(safe-area-inset-top))] left-4 z-20">
          <StudioIconButton
            icon={<X className="h-5 w-5" />}
            label={t("card.close")}
            onClick={onClose}
            variant="secondary"
          />
        </div>

        <CardPictures card={card} />

        <div className="z-10 flex min-h-0 w-full flex-1 flex-col overflow-hidden bg-body border-border md:w-[40%] md:flex-none md:border-l">
          <CardAbout card={card} />
        </div>
      </div>
    </Dialog>
  );
}
