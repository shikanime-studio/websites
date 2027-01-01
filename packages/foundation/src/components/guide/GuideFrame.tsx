import type { ReadingPage, StudioReadingProps } from "@shikanime-studio/design";
import type { Page } from "@shikanime-studio/guide/pages";
import type { ReactNode } from "react";
import { StudioReading } from "@shikanime-studio/design";
import { useLanguage, useStudioWords } from "@shikanime-studio/design/i18n";
import { Spot } from "@shikanime-studio/guide";
import * as Pages from "@shikanime-studio/guide/pages";
import { GuideAddress } from "../../guide/address";

interface GuideFrameProps extends Pick<StudioReadingProps, "parts"> {
  /** What the address has after `/guide/`. */
  path: string;
  children: ReactNode;
}

const listed = ({ path, label }: Page): ReadingPage => ({
  href: Spot.toAddress(GuideAddress, { path }),
  label,
});

/** The pages of the guide around one of them, also around one made by an app. */
export function GuideFrame({ path, parts, children }: GuideFrameProps) {
  const words = useStudioWords();
  const language = useLanguage();
  const { before, after } = Pages.around(path, language);
  return (
    <StudioReading
      after={after && listed(after)}
      before={before && listed(before)}
      current={Spot.toAddress(GuideAddress, { path })}
      groups={Pages.groupsIn(language).map(({ name, pages }) => ({
        name,
        pages: pages.map(listed),
      }))}
      label={words.guidePages}
      parts={parts}
    >
      {children}
    </StudioReading>
  );
}
