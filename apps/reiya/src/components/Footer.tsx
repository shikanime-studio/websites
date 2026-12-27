import { StudioFooter } from "@shikanime-studio/design";
import { Link } from "@tanstack/react-router";
import { useWords } from "../i18n/messages";

export function Footer() {
  const t = useWords();
  return (
    <StudioFooter
      current="Reiya"
      links={[{ href: "/privacy-notices", label: t("nav.privacy") }]}
      renderLink={({ href, className, children, ...rest }) => (
        <Link className={className} to={href} {...rest}>
          {children}
        </Link>
      )}
    />
  );
}
