import { StudioTabBar } from "@shikanime-studio/design";
import { RouterLink } from "@shikanime-studio/design/router";
import { usePages } from "../../hooks/usePages";
import { useWords } from "../../i18n/messages";

/** What the narrowest phone has room for, beside Home. */
const Room = 5;

/**
 * The app's pages on a phone, in place of the header's links. Those who manage
 * apps and people have more than fit, and find security on the first page.
 */
export function TabBar() {
  const t = useWords();
  const { home, pages } = usePages();
  const tabs =
    pages.length > Room
      ? pages.filter(({ href }) => href !== "/settings/security")
      : pages;
  return (
    <StudioTabBar
      home={home}
      label={t("nav.phone")}
      renderLink={(props) => <RouterLink {...props} />}
      tabs={tabs}
    />
  );
}
