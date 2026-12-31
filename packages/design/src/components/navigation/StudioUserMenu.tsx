import type { DropdownMenuItemData } from "@astryxdesign/core/DropdownMenu";
import type { SignIn } from "../../way-in";
import { Avatar } from "@astryxdesign/core/Avatar";
import { DropdownMenu } from "@astryxdesign/core/DropdownMenu";
import { useSyncExternalStore } from "react";
import { useStudioWords } from "../../i18n/words";
import { wayIn } from "../../way-in";
import { Icon } from "../icons/Icon";
import { StudioIconButton } from "../icons/StudioIconButton";
import { StudioByWidth } from "./StudioByWidth";
import { StudioLeaving } from "./StudioLeaving";

/** Where the account that every app shares is kept. */
const accountPage = "https://accounts.shikanime.studio/settings";

export interface StudioUserMenuProps {
  /** `undefined` until it is known, `null` for who is not signed in. */
  user:
    | {
        name?: string | null | undefined;
        email?: string | null | undefined;
        image?: string | null | undefined;
      }
    | null
    | undefined;
  signIn: SignIn;
  onSignOut: () => void | Promise<void>;
  /** Opens their account. By default, the one in Accounts. */
  onAccount?: () => void;
  /** The app's own pages for them, between the account and the way out. */
  items?: DropdownMenuItemData[];
}

const never = () => () => {};

/** The last thing in every header: who is signed in, or the way to do it. */
export function StudioUserMenu({
  user,
  signIn,
  onSignOut,
  onAccount,
  items = [],
}: StudioUserMenuProps) {
  const words = useStudioWords();
  const isInBrowser = useSyncExternalStore(
    never,
    () => true,
    () => false,
  );

  // Nothing, over a way in that turns into a name a moment later. A page made
  // on the server never knows: only the browser asks who is signed in.
  if (!isInBrowser || user === undefined) {
    return null;
  }

  if (user === null) {
    return (
      <StudioByWidth>
        {(isIconOnly) => (
          <StudioIconButton
            {...wayIn(signIn)}
            icon={
              <Icon>
                <circle cx="8" cy="5" r="3" />
                <path d="M2.5 14a5.5 5.5 0 0 1 11 0" />
              </Icon>
            }
            isIconOnly={isIconOnly}
            label={words.signIn}
            size="sm"
            variant="primary"
          />
        )}
      </StudioByWidth>
    );
  }

  const name = user.name || words.account;
  return (
    <StudioByWidth>
      {(isIconOnly) => (
        <DropdownMenu
          alignment="end"
          button={{
            label: name,
            variant: "ghost",
            size: "sm",
            isIconOnly,
            ...(isIconOnly ? { tooltip: name } : {}),
            icon: (
              <Avatar
                name={user.name || user.email || words.account}
                size={isIconOnly ? "sm" : "xsm"}
                src={user.image ?? ""}
              />
            ),
          }}
          hasChevron={!isIconOnly}
          items={[
            {
              label: name,
              description: user.email ?? undefined,
              ...(onAccount
                ? { onClick: onAccount }
                : {
                    endContent: <StudioLeaving to={accountPage} />,
                    onClick: () => {
                      window.location.assign(accountPage);
                    },
                  }),
            },
            ...items,
            { type: "divider" },
            { label: words.signOut, onClick: () => void onSignOut() },
          ]}
        />
      )}
    </StudioByWidth>
  );
}
