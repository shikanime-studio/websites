import type { OwnPageType } from "@shikanime-studio/links-sdk/contract";
import { useAtomValue } from "@effect/atom-react";
import { StudioContentLoading } from "@shikanime-studio/design";
import { FailureText } from "@shikanime-studio/foundation/failure-text";
import { match } from "effect/reactivity/AsyncResult";
import { ownPageAtom } from "../../rpc/client";
import { AboutYou } from "./AboutYou";
import { LinkWindow } from "./LinkWindow";
import { OwnHeader } from "./OwnHeader";
import { OwnLinks } from "./OwnLinks";

/** The page of who is signed in, which they change where it stands. */
export function OwnPage() {
  return match(useAtomValue(ownPageAtom), {
    onInitial: () => <StudioContentLoading />,
    onFailure: ({ cause }) => (
      <FailureText cause={cause} own={(never: never) => never} />
    ),
    onSuccess: ({ value }) => <Known page={value} />,
  });
}

function Known({ page: { handle, about, links } }: { page: OwnPageType }) {
  return (
    <div className="mx-auto flex w-full max-w-lg flex-col gap-6">
      <OwnHeader handle={handle} isOpen={links.length > 0} />
      <AboutYou about={about} />
      <OwnLinks links={links} />
      <LinkWindow links={links} />
    </div>
  );
}
