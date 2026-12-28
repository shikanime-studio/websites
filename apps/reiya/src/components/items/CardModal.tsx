import type { Card as CardData } from "../../rpc/contract";
import { Button } from "@astryxdesign/core/Button";
import { Dialog } from "@astryxdesign/core/Dialog";
import { useMediaQuery } from "@astryxdesign/core/hooks";
import { IconButton } from "@astryxdesign/core/IconButton";
import { formattingTag, useLanguage } from "@shikanime-studio/design/i18n";
import * as stylex from "@stylexjs/stylex";
import { Image } from "@unpic/react";
import {
  ArrowUp,
  Bookmark,
  Check,
  CheckCircle,
  Ellipsis,
  Heart,
  Share,
  X,
} from "lucide-react";
import { useRef, useState } from "react";
import { useArtistName } from "../../hooks/useArtistName";
import { useWords } from "../../i18n/messages";

const styles = stylex.create({
  request: { flex: "1" },
});

interface CardModalProps {
  card: CardData;
  onClose: () => void;
}

const RE_WHITESPACE = /\s/g;

/** Holds the place of what the artist writes about the piece. */
const SAMPLE =
  "Lorem ipsum dolor sit amet, consectetur adipiscing elit. Sed do eiusmod tempor incididunt ut labore et dolore magna aliqua. Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat.";

export function CardModal({ card, onClose }: CardModalProps) {
  const t = useWords();
  const artistName = useArtistName()(card.artist);
  const price = new Intl.NumberFormat(formattingTag[useLanguage()], {
    style: "currency",
    currency: "EUR",
  }).format(20 + (String(card.id).length % 80));
  const isPhone = useMediaQuery("(max-width: 767.98px)");
  const [showScrollTop, setShowScrollTop] = useState(false);
  const imageContainerRef = useRef<HTMLDivElement>(null);

  const handleScroll = () => {
    if (imageContainerRef.current) {
      const { scrollTop } = imageContainerRef.current;
      setShowScrollTop(scrollTop > 200);
    }
  };

  const scrollToTop = () => {
    if (imageContainerRef.current) {
      imageContainerRef.current.scrollTo({
        top: 0,
        behavior: "smooth",
      });
    }
  };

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
          <IconButton
            icon={<X className="h-5 w-5" />}
            label={t("card.close")}
            onClick={onClose}
            variant="secondary"
          />
        </div>

        <div className="absolute top-[max(1rem,env(safe-area-inset-top))] right-4 z-20 flex gap-2 md:hidden">
          <IconButton
            icon={<Bookmark className="h-4 w-4" />}
            label={t("card.save")}
            variant="secondary"
          />
          <IconButton
            icon={<Ellipsis className="h-4 w-4" />}
            label={t("card.more")}
            variant="secondary"
          />
        </div>

        <div
          ref={imageContainerRef}
          onScroll={handleScroll}
          className="scrollbar-hide relative flex h-2/5 w-full shrink-0 flex-col overflow-y-auto overscroll-contain bg-surface md:h-auto md:w-[60%]"
        >
          <div className="flex flex-col gap-4 p-4 md:p-8">
            {card.images.map((img) => (
              <div
                key={img.src}
                className="relative w-full overflow-hidden bg-body"
              >
                <Image
                  src={img.src}
                  width={img.width}
                  height={img.height}
                  alt={card.title}
                  layout="constrained"
                  className="h-auto w-full object-contain"
                />
              </div>
            ))}
          </div>

          <div
            className={`absolute right-6 bottom-6 z-30 transition duration-(--studio-motion-arrive) ${
              showScrollTop
                ? "translate-y-0 opacity-100"
                : "pointer-events-none translate-y-10 opacity-0"
            }`}
          >
            <IconButton
              icon={<ArrowUp className="h-5 w-5" />}
              isDisabled={!showScrollTop}
              label={t("card.top")}
              onClick={scrollToTop}
              variant="secondary"
            />
          </div>
        </div>

        <div className="z-10 flex min-h-0 w-full flex-1 flex-col overflow-hidden bg-body border-border md:w-[40%] md:flex-none md:border-l">
          <div className="sticky top-0 z-10 hidden justify-end gap-2 p-4 md:flex">
            <IconButton
              icon={<Bookmark className="h-5 w-5" />}
              label={t("card.save")}
              variant="ghost"
            />
            <IconButton
              icon={<Ellipsis className="h-5 w-5" />}
              label={t("card.more")}
              variant="ghost"
            />
          </div>

          <div className="flex flex-1 flex-col gap-6 overflow-y-auto overscroll-contain px-6 pt-2 pb-8 md:px-8">
            <div className="text-sm text-secondary">{t("card.kind")}</div>

            <div className="flex flex-col gap-2">
              <h2 className="studio-heading text-3xl">{card.title}</h2>
              <div className="flex items-baseline gap-2">
                <span className="text-2xl font-semibold text-primary">
                  {t("card.from", { price })}
                </span>
              </div>
            </div>

            <div className="flex flex-col gap-2 text-sm text-secondary">
              <div className="flex items-center gap-2">
                <Check className="text-secondary" /> {t("card.personal")}
              </div>
              <div className="flex items-center gap-2 text-secondary">
                <X className="text-secondary" /> {t("card.monetized")}
              </div>
              <div className="flex items-center gap-2 text-secondary">
                <X className="text-secondary" /> {t("card.commercial")}
              </div>
            </div>

            <div className="flex items-center gap-3 border border-border bg-surface p-4">
              <Image
                src={card.artist.avatar.src}
                width={48}
                height={48}
                alt={artistName}
                layout="constrained"
                className="h-12 w-12 rounded-full ring-2 ring-body"
              />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1 font-semibold text-primary">
                  <span className="truncate">{artistName}</span>
                  {card.artist.verified && (
                    <CheckCircle className="text-accent h-3 w-3 shrink-0" />
                  )}
                </div>
                <div className="truncate text-sm text-secondary">
                  @{artistName.replace(RE_WHITESPACE, "").toLowerCase()}
                </div>
              </div>
            </div>

            <div className="border-accent border-l-2 py-1 pl-4 text-sm leading-relaxed text-secondary">
              {t("card.note")}
            </div>

            <div className="border-b border-border">
              <div className="flex gap-6">
                <button
                  type="button"
                  className="border-b-2 border-accent-bg pb-3 text-sm font-semibold"
                >
                  {t("card.description")}
                </button>
                <button
                  type="button"
                  className="border-b-2 border-transparent pb-3 text-sm font-medium text-secondary hover:text-secondary"
                >
                  {t("card.reviews", { count: card.reviewCount })}
                </button>
              </div>
            </div>

            <div className="flex flex-col gap-4 text-sm leading-relaxed text-secondary">
              <p lang="la">{SAMPLE}</p>
              <ul className="flex list-disc flex-col gap-1 pl-4">
                <li>{t("card.quality")}</li>
                <li>{t("card.colour")}</li>
                <li>{t("card.addOn")}</li>
              </ul>
            </div>
          </div>

          <div className="sticky bottom-0 mt-auto border-t border-border bg-body p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
            <div className="flex gap-3">
              <Button
                label={t("card.request")}
                variant="primary"
                xstyle={styles.request}
              />
              <IconButton
                icon={<Heart className="h-5 w-5" />}
                label={t("card.like")}
                variant="secondary"
              />
              <IconButton
                icon={<Share className="h-5 w-5" />}
                label={t("card.share")}
                variant="secondary"
              />
            </div>
          </div>
        </div>
      </div>
    </Dialog>
  );
}
