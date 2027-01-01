import type { OwnPageType } from "@shikanime-studio/links-sdk/contract";
import { StudioContentLoading } from "@shikanime-studio/design";
import { Loaded } from "@shikanime-studio/foundation/loading/loaded";
import { NotLoaded } from "@shikanime-studio/foundation/loading/not-loaded";
import { ownPageAtom } from "../../rpc/client";
import { AboutYou } from "./AboutYou";
import { LinkWindow } from "./LinkWindow";
import { OwnHeader } from "./OwnHeader";
import { OwnLinks } from "./OwnLinks";

/** The page of who is signed in, which they change where it stands. */
export function OwnPage() {
  return (
    <Loaded
      atom={ownPageAtom}
      failed={(unread) => (
        <NotLoaded {...unread} own={(never: never) => never} />
      )}
      waiting={<StudioContentLoading />}
    >
      {(own) => <Known page={own} />}
    </Loaded>
  );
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
