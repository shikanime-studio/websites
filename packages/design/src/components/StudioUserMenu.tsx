import type { DropdownMenuItemData } from "@astryxdesign/core/DropdownMenu";
import { Avatar } from "@astryxdesign/core/Avatar";
import { Button } from "@astryxdesign/core/Button";
import { DropdownMenu } from "@astryxdesign/core/DropdownMenu";
import { useSyncExternalStore } from "react";
import { UserIcon } from "./icons";
import { StudioByWidth } from "./StudioByWidth";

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
  /** The page where they sign in, or what takes them there. */
  signIn: string | (() => void | Promise<void>);
  onSignOut: () => void | Promise<void>;
  /** Opens their account. By default, the one in Accounts. */
  onAccount?: () => void;
  /** The app's own pages for them, between the account and the way out. */
  items?: DropdownMenuItemData[];
  labels?: { signIn: string; signOut: string; account: string };
}

const english = {
  signIn: "Sign in",
  signOut: "Sign out",
  account: "Your account",
};

const never = () => () => {};

/** The last thing in every header: who is signed in, or the way to do it. */
export function StudioUserMenu({
  user,
  signIn,
  onSignOut,
  onAccount = () => {
    window.location.assign(accountPage);
  },
  items = [],
  labels = english,
}: StudioUserMenuProps) {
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
          <Button
            {...(typeof signIn === "string"
              ? { href: signIn }
              : { clickAction: signIn })}
            icon={<UserIcon />}
            isIconOnly={isIconOnly}
            label={labels.signIn}
            size="sm"
            variant="primary"
          />
        )}
      </StudioByWidth>
    );
  }

  const name = user.name || labels.account;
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
            icon: (
              <Avatar
                name={user.name || user.email || "You"}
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
              onClick: onAccount,
            },
            ...items,
            { type: "divider" },
            { label: labels.signOut, onClick: () => void onSignOut() },
          ]}
        />
      )}
    </StudioByWidth>
  );
}
