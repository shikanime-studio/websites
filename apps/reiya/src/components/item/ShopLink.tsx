import { StudioLeavingLink } from "@shikanime-studio/design";
import { useWords } from "../../i18n/messages";

const Www = /^www\./;

/** The way to the page where its maker sells a piece. */
export function ShopLink({ url }: { url: string }) {
  const t = useWords();
  const site = new URL(url).hostname.replace(Www, "");
  return (
    <StudioLeavingLink
      className="bg-accent-bg text-on-accent flex min-h-11 w-full items-center justify-center gap-2 px-4 font-semibold"
      href={url}
      rel="nofollow"
      target="_blank"
    >
      {t("item.buy", { site })}
    </StudioLeavingLink>
  );
}
