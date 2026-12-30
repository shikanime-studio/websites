import { IconButton } from "@astryxdesign/core/IconButton";
import { useAtom, useAtomSuspense } from "@effect/atom-react";
import { GuideAddress, labelOf } from "@shikanime-studio/app/guide";
import { GuideLanguage } from "@shikanime-studio/app/guide/language";
import { GuideList } from "@shikanime-studio/app/guide/list";
import { GuideNext } from "@shikanime-studio/app/guide/next";
import { GuideText } from "@shikanime-studio/app/guide/text";
import { StudioLoading } from "@shikanime-studio/design";
import { useStudioWords } from "@shikanime-studio/design/i18n";
import { Spot } from "@shikanime-studio/guide";
import { useNavigate } from "@tanstack/react-router";
import { Option } from "effect";
import { ArrowLeft, ExternalLink, List } from "lucide-react";
import { Suspense, useState } from "react";
import { useWords } from "../../i18n/messages";
import { guideTextAtom, guideTrailAtom } from "../../lib/guide/guide-atoms";

/** The guide beside the photo, to read while doing what it says. */
export function GuidePanel() {
  const t = useWords();
  const { guidePages: pages } = useStudioWords();
  const [{ before, now }, dispatch] = useAtom(guideTrailAtom);
  const [isList, setIsList] = useState(false);
  const navigate = useNavigate();
  return (
    <div className="flex h-full min-h-0 flex-col">
      {/* Away from the side, where the edge of the panel is taken hold of. */}
      <div className="border-border flex shrink-0 items-center gap-1 border-b px-3">
        <IconButton
          icon={<ArrowLeft aria-hidden className="h-3.5 w-3.5" />}
          isDisabled={before.length === 0}
          label={t("guide.back")}
          onClick={() => dispatch({ _tag: "back" })}
          size="sm"
          tooltip={t("guide.back")}
          variant="ghost"
        />
        <button
          aria-expanded={isList}
          className="flex min-h-8 min-w-0 flex-1 items-center gap-2 text-left text-sm font-medium"
          onClick={() => setIsList(!isList)}
          type="button"
        >
          <List aria-hidden className="h-3.5 w-3.5 shrink-0" />
          <span className="sr-only">{pages}</span>
          <span className="truncate">{labelOf(now.path)}</span>
        </button>
        <IconButton
          href={Spot.toAddress(GuideAddress, now)}
          icon={<ExternalLink aria-hidden className="h-3.5 w-3.5" />}
          label={t("guide.apart")}
          size="sm"
          target="_blank"
          tooltip={t("guide.apart")}
          variant="ghost"
        />
      </div>
      <div className="scrollbar-thin min-h-0 flex-1 overflow-y-auto p-3">
        {isList ? (
          <GuideList
            path={now.path}
            onOpen={(href) => {
              setIsList(false);
              Option.match(
                Spot.fromAddress(GuideAddress, new URL(href, location.href)),
                {
                  onNone: () => void navigate({ href }),
                  onSome: (spot) => dispatch({ _tag: "open", spot }),
                },
              );
            }}
          />
        ) : (
          <>
            <GuideLanguage />
            <Suspense fallback={<StudioLoading />}>
              <Page
                spot={now}
                onOpen={(spot) => dispatch({ _tag: "open", spot })}
              />
            </Suspense>
          </>
        )}
      </div>
    </div>
  );
}

function Page({
  spot,
  onOpen,
}: {
  spot: Spot.Spot;
  onOpen: (spot: Spot.Spot) => void;
}) {
  const { value } = useAtomSuspense(guideTextAtom(spot.path));
  return (
    <>
      <GuideText isBeside html={value} spot={spot} onOpen={onOpen} />
      <GuideNext path={spot.path} onOpen={onOpen} />
    </>
  );
}
