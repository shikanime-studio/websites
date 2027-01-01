import { Link } from "@astryxdesign/core/Link";
import { useStudioWords } from "@shikanime-studio/design/i18n";
import { Spot } from "@shikanime-studio/guide";
import { GuideAddress } from "../../guide/address";
import { start } from "../../guide/guide";

/** Where an app is still empty: the way to learn it. */
export function GuideOffer() {
  const words = useStudioWords();
  return (
    <p className="text-secondary m-0 flex flex-wrap items-center gap-x-1.5 text-sm">
      {words.guideNew}
      <Link
        className="inline-flex min-h-10 items-center"
        href={Spot.toAddress(GuideAddress, start)}
      >
        {words.guideStart}
      </Link>
    </p>
  );
}
