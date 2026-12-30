import type { Page } from "@shikanime-studio/guide/pages";
import { useStudioWords } from "@shikanime-studio/design/i18n";
import { Spot } from "@shikanime-studio/guide";
import * as Pages from "@shikanime-studio/guide/pages";
import { GuideAddress } from "../../guide/guide";
import { isPlain } from "../../guide/press";

/** Under a page: the ones to read before and after it. */
export function GuideNext({
  path,
  onOpen,
}: {
  path: string;
  onOpen: (spot: Spot.Spot) => void;
}) {
  const words = useStudioWords();
  const { before, after } = Pages.around(path);
  const linkTo = ({ path, label }: Page, word: string) => (
    <a
      className="studio-guide__next"
      href={Spot.toAddress(GuideAddress, { path })}
      onClick={(event) => {
        if (!isPlain(event)) return;
        event.preventDefault();
        onOpen({ path });
      }}
    >
      <span className="studio-label">{word}</span>
      {label}
    </a>
  );
  return (
    <div className="studio-guide__around">
      {before ? linkTo(before, words.guideBefore) : <span />}
      {after && linkTo(after, words.guideAfter)}
    </div>
  );
}
