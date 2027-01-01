import type { Review } from "@shikanime-studio/fade-sdk/shared-module";
import type { MarketAsked } from "../../lib/address";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { StudioBlockLoading, StudioPageHeader } from "@shikanime-studio/design";
import { NotAnAdmin } from "@shikanime-studio/fade-sdk/shared-module";
import { SignedIn } from "@shikanime-studio/foundation/auth/client";
import { Loaded } from "@shikanime-studio/foundation/loading/loaded";
import { NotLoaded } from "@shikanime-studio/foundation/loading/not-loaded";
import { Cause } from "effect";
import { useWords } from "../../i18n/messages";
import { toReviewAtom } from "../../lib/market/market-atoms";
import { ModuleFrame } from "../plugins/ModuleFrame";
import { ReportedModules } from "./ReportedModules";
import { StoppedModules } from "./StoppedModules";
import { WaitingModule } from "./WaitingModule";

/** What people sent and reported, for the admins of the studio. */
export function ReviewPage({ asked }: { asked: MarketAsked }) {
  const t = useWords();
  return (
    <ModuleFrame
      asked={{ workspace: asked.workspace }}
      module={t("market.review")}
    >
      <StudioPageHeader
        title={t("market.review")}
        lede={t("market.adminsOnly")}
      />
      <SignedIn
        callbackURL="/modules/review"
        waiting={<StudioBlockLoading height={240} />}
        why={t("market.reviewSignIn")}
      >
        {() => <ToReview asked={asked} />}
      </SignedIn>
    </ModuleFrame>
  );
}

function ToReview({ asked }: { asked: MarketAsked }) {
  const t = useWords();
  return (
    <Loaded
      atom={toReviewAtom}
      // The page already says that it is for admins.
      failed={(unread) =>
        Cause.squash(unread.cause) instanceof NotAnAdmin ? null : (
          <NotLoaded {...unread} own={() => t("sharing.failed")} />
        )
      }
      waiting={<StudioBlockLoading height={240} />}
    >
      {(review) => <AllToReview asked={asked} review={review} />}
    </Loaded>
  );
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
