import type { Review } from "@shikanime-studio/fade-sdk/shared-module";
import type { MarketAsked } from "../../lib/address";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { Skeleton } from "@astryxdesign/core/Skeleton";
import { useAtomValue } from "@effect/atom-react";
import { StudioPageHeader } from "@shikanime-studio/design";
import { NotAnAdmin } from "@shikanime-studio/fade-sdk/shared-module";
import {
  SignInButton,
  useStudioUser,
} from "@shikanime-studio/foundation/auth/client";
import { Cause } from "effect";
import { builder } from "effect/reactivity/AsyncResult";
import { useWords } from "../../i18n/messages";
import { toReviewAtom } from "../../lib/market/market-atoms";
import { ModuleFrame } from "../plugins/ModuleFrame";
import { ReportedModules } from "./ReportedModules";
import { StoppedModules } from "./StoppedModules";
import { WaitingModule } from "./WaitingModule";

/** What people sent and reported, for the admins of the studio. */
export function ReviewPage({ asked }: { asked: MarketAsked }) {
  const t = useWords();
  const user = useStudioUser();
  return (
    <ModuleFrame
      asked={{ workspace: asked.workspace }}
      module={t("market.review")}
    >
      <StudioPageHeader
        title={t("market.review")}
        lede={t("market.adminsOnly")}
      />
      {user === undefined && <Skeleton height={240} />}
      {user === null && (
        <div className="flex flex-col items-start gap-3">
          <p className="m-0">{t("market.reviewSignIn")}</p>
          <SignInButton callbackURL="/modules/review" size="md" />
        </div>
      )}
      {user && <ToReview asked={asked} />}
    </ModuleFrame>
  );
}

function ToReview({ asked }: { asked: MarketAsked }) {
  const t = useWords();
  return builder(useAtomValue(toReviewAtom))
    .onInitial(() => <Skeleton height={240} />)
    .onSuccess((review) => <AllToReview asked={asked} review={review} />)
    .onFailure((cause) => {
      // The page already says that it is for admins.
      const isRefused = Cause.squash(cause) instanceof NotAnAdmin;
      return isRefused ? null : <p role="alert">{t("sharing.failed")}</p>;
    })
    .render();
}

function AllToReview({
  asked,
  review: { waiting, reported, stopped },
}: {
  asked: MarketAsked;
  review: Review;
}) {
  const t = useWords();
  // Each makes a page of its own and draws, so one is open at a time.
  const open =
    waiting.find(({ module }) => module === asked.module) ?? waiting.at(0);
  return (
    <div className="flex flex-col gap-8">
      {waiting.length === 0 ? (
        <EmptyState title={t("market.reviewNone")} />
      ) : (
        <ul
          aria-label={t("market.review")}
          className="m-0 flex list-none flex-col gap-3 p-0"
        >
          {waiting.map((version) => (
            <WaitingModule
              key={version.module}
              asked={asked}
              isOpen={version === open}
              version={version}
            />
          ))}
        </ul>
      )}
      <ReportedModules reported={reported} />
      <StoppedModules stopped={stopped} />
    </div>
  );
}
