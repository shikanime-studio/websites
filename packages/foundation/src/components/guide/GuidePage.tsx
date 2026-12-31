import type { ReadingPage } from "@shikanime-studio/design";
import type { Page, Text } from "@shikanime-studio/guide/pages";
import { StudioReading } from "@shikanime-studio/design";
import { useStudioWords } from "@shikanime-studio/design/i18n";
import { Spot } from "@shikanime-studio/guide";
import * as Pages from "@shikanime-studio/guide/pages";
import { useLocation, useNavigate } from "@tanstack/react-router";
import { useMemo } from "react";
import { GuideAddress } from "../../guide/guide";
import { GuideLanguage } from "./GuideLanguage";
import { GuideText } from "./GuideText";

const listed = ({ path, label }: Page): ReadingPage => ({
  href: Spot.toAddress(GuideAddress, { path }),
  label,
});
const groups = Pages.groups.map(({ name, pages }) => ({
  name,
  pages: pages.map(listed),
}));

/** The guide of an app on a page of its own. */
export function GuidePage({
  path = "",
  text,
}: {
  /** What the address has after `/guide/`. */
  path?: string | undefined;
  /** What `readGuide` gave for the path. */
  text: Text | null;
}) {
  const words = useStudioWords();
  const { hash } = useLocation();
  const spot = useMemo<Spot.Spot>(
    () => (hash === "" ? { path } : { path, part: hash }),
    [path, hash],
  );
  const navigate = useNavigate();
  const { before, after } = Pages.around(path);
  return (
    <StudioReading
      after={after && listed(after)}
      before={before && listed(before)}
      current={Spot.toAddress(GuideAddress, { path })}
      groups={groups}
      label={words.guidePages}
      parts={text?.headings}
    >
      <GuideLanguage />
      <GuideText
        html={text?.html ?? null}
        spot={spot}
        onOpen={(next) =>
          void navigate({ href: Spot.toAddress(GuideAddress, next) })
        }
      />
    </StudioReading>
  );
}
