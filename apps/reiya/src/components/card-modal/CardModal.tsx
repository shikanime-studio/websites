import type { Card } from "@shikanime-studio/reiya-sdk/contract";
import { Dialog } from "@astryxdesign/core/Dialog";
import { useMediaQuery } from "@astryxdesign/core/hooks";
import { StudioIconButton } from "@shikanime-studio/design";
import { X } from "lucide-react";
import { useWords } from "../../i18n/messages";
import { isOffered } from "../../lib/card";
import { CardAbout } from "./CardAbout";
import { CardActions } from "./CardActions";
import { CardDetails } from "./CardDetails";
import { CardOrder } from "./CardOrder";
import { CardPictures } from "./CardPictures";

interface CardModalProps {
  card: Card;
  onClose: () => void;
}

/** A card over the page: its pictures on one side, what it is on the other. */
export function CardModal({ card, onClose }: CardModalProps) {
  const t = useWords();
  const isPhone = useMediaQuery("(max-width: 767.98px)");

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
        <div className="absolute top-[max(1rem,env(safe-area-inset-top))] right-4 z-20 flex gap-2 md:hidden">
          <CardActions variant="secondary" />
        </div>

        <CardPictures card={card} />

        <div className="z-10 flex min-h-0 w-full flex-1 flex-col overflow-hidden bg-body border-border md:w-[40%] md:flex-none md:border-l">
          <div className="sticky top-0 z-10 hidden justify-end gap-2 p-4 md:flex">
            <CardActions variant="ghost" />
          </div>
          {isOffered(card) ? (
            <>
              <CardDetails card={card} />
              <CardOrder />
            </>
          ) : (
            <CardAbout card={card} />
          )}
        </div>
      </div>
    </Dialog>
  );
}
