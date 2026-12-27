import { useAtomValue } from "@effect/atom-react";
import { SessionMenu } from "@shikanime-studio/app/auth/client";
import { StudioHeader } from "@shikanime-studio/design";
import { StudioLanguagePicker } from "@shikanime-studio/design/i18n";
import { RouterLink } from "@shikanime-studio/design/router";
import { useRouterState } from "@tanstack/react-router";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { useWords } from "../i18n/messages";
import { usageAtom } from "../lib/drive/drive-atoms";

/** The way to the drive is only shown to who has one. */
export function Navbar() {
  const t = useWords();
  const hasDrive = AsyncResult.isSuccess(useAtomValue(usageAtom));
  const isDrive = useRouterState({
    select: ({ location }) => location.pathname.startsWith("/drive"),
  });
  const links = [
    { href: "/", label: t("nav.send"), active: !isDrive },
    { href: "/drive", label: t("nav.drive"), active: isDrive },
  ];
  return (
    <StudioHeader
      brand={{ name: "Transfert", href: "/" }}
      language={<StudioLanguagePicker />}
      links={hasDrive ? links : []}
      // The links are hidden on a phone, where one place to go is enough.
      menu={
        hasDrive
          ? RouterLink({
              className: "studio-nav-link",
              ...(isDrive
                ? { href: "/", children: t("nav.send") }
                : { href: "/drive", children: t("nav.drive") }),
            })
          : null
      }
      renderLink={RouterLink}
      user={<SessionMenu />}
    />
  );
}
