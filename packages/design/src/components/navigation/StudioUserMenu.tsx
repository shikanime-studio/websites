import type { DropdownMenuItemData } from "@astryxdesign/core/DropdownMenu";
import type { SignIn } from "../../way-in";
import { DropdownMenu } from "@astryxdesign/core/DropdownMenu";
import { useSyncExternalStore } from "react";
import { useStudioWords } from "../../i18n/words";
import { wayIn } from "../../way-in";
import { Icon } from "../icons/Icon";
import { StudioIconButton } from "../icons/StudioIconButton";
import { StudioAvatar } from "../picture/StudioAvatar";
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

/** A page made on the server never knows who is signed in. */
const useIsInBrowser = () =>
  useSyncExternalStore(
    never,
    () => true,
    () => false,
  );

/**
 * The last thing in every header: the photo of who is signed in, whose name is
 * in the menu behind it, or the way to sign in.
 */
export function StudioUserMenu({ user, signIn, ...menu }: StudioUserMenuProps) {
  const isInBrowser = useIsInBrowser();
  // Nothing, over a way in that turns into a photo a moment later.
  if (!isInBrowser || user === undefined) return null;
  return user === null ? (
    <SignInKey signIn={signIn} />
  ) : (
    <SignedInMenu {...menu} user={user} />
  );
}

function SignInKey({ signIn }: { signIn: SignIn }) {
  const words = useStudioWords();
  return (
    <StudioIconButton
      {...wayIn(signIn)}
      icon={
        <Icon>
          <circle cx="8" cy="5" r="3" />
          <path d="M2.5 14a5.5 5.5 0 0 1 11 0" />
        </Icon>
      }
      isIconOnly
      label={words.signIn}
      size="sm"
      variant="primary"
    />
  );
}

/** Opens their account: what the app does for it, or the page in Accounts. */
const toAccount = (onAccount?: () => void) =>
  onAccount
    ? { onClick: onAccount }
    : {
        endContent: <StudioLeaving to={accountPage} />,
        onClick: () => {
          window.location.assign(accountPage);
        },
      };

function SignedInMenu({
  user,
  onSignOut,
  onAccount,
  items = [],
}: Omit<StudioUserMenuProps, "signIn" | "user"> & {
  user: NonNullable<StudioUserMenuProps["user"]>;
}) {
  const words = useStudioWords();
  const name = user.name || words.account;
  const photo = (
    <StudioAvatar
      name={user.name || user.email || words.account}
      size="sm"
      src={user.image}
    />
  );
  return (
    <DropdownMenu
      alignment="end"
      button={{
        label: name,
        variant: "ghost",
        size: "sm",
        isIconOnly: true,
        tooltip: name,
        icon: photo,
      }}
      hasChevron={false}
      items={[
        {
          label: name,
          description: user.email ?? undefined,
          ...toAccount(onAccount),
        },
        ...items,
        { type: "divider" },
        { label: words.signOut, onClick: () => void onSignOut() },
      ]}
    />
  );
}
