import { StudioFooter } from "@shikanime-studio/design";
import { Link } from "@tanstack/react-router";

export function Footer() {
  return (
    <StudioFooter
      current="Reiya"
      links={[{ href: "/privacy-notices", label: "Privacy" }]}
      renderLink={({ href, className, children, ...rest }) => (
        <Link className={className} to={href} {...rest}>
          {children}
        </Link>
      )}
    />
  );
}
