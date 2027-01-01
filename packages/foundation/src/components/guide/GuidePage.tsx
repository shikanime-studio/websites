import type { Text } from "@shikanime-studio/guide/pages";
import { useLanguage } from "@shikanime-studio/design/i18n";
import { Spot } from "@shikanime-studio/guide";
import * as Pages from "@shikanime-studio/guide/pages";
import { useLocation, useNavigate } from "@tanstack/react-router";
import { Option } from "effect";
import { useMemo } from "react";
import { GuideAddress } from "../../guide/address";
import { GuideFrame } from "./GuideFrame";
import { GuideLanguage } from "./GuideLanguage";
import { GuideText } from "./GuideText";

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
  const wanted = useLanguage();
  const { hash } = useLocation();
  const spot = useMemo<Spot.Spot>(
    () => (hash === "" ? { path } : { path, part: hash }),
    [path, hash],
  );
  const navigate = useNavigate();
  const language = Option.match(Pages.find(path, wanted), {
    onNone: () => wanted,
    onSome: (page) => page.language,
  });
  return (
    <GuideFrame parts={text?.headings} path={path}>
      <GuideLanguage language={language} />
      <GuideText
        html={text?.html ?? null}
        language={language}
        spot={spot}
        onOpen={(next) =>
          void navigate({ href: Spot.toAddress(GuideAddress, next) })
        }
      />
    </GuideFrame>
  );
}
