import { IconButton } from "@astryxdesign/core/IconButton";
import { Bookmark, Ellipsis } from "lucide-react";
import { useWords } from "../../i18n/messages";

/** Over the pictures on a phone, and over the details elsewhere. */
const SIZES = { secondary: "h-4 w-4", ghost: "h-5 w-5" };

export function CardActions({ variant }: { variant: keyof typeof SIZES }) {
  const t = useWords();
  const size = SIZES[variant];
  return (
    <>
      <IconButton
        icon={<Bookmark className={size} />}
        label={t("card.save")}
        variant={variant}
      />
      <IconButton
        icon={<Ellipsis className={size} />}
        label={t("card.more")}
        variant={variant}
      />
    </>
  );
}
