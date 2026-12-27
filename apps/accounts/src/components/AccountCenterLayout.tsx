import type { LucideIcon } from "lucide-react";
import type { MessageKey } from "../i18n/messages";
import { useSignOut } from "@shikanime-studio/app/auth/client";
import { StudioMark, studioSite } from "@shikanime-studio/design";
import { Link, Outlet, useRouterState } from "@tanstack/react-router";
import { CircleUserRound, LogOut, ShieldCheck } from "lucide-react";
import { useWords } from "../i18n/messages";

interface NavItem {
  to: "/settings" | "/settings/security";
  label: MessageKey;
  icon: LucideIcon;
  isActive: (pathname: string) => boolean;
}

const NAV_ITEMS: NavItem[] = [
  {
    to: "/settings",
    label: "profilesAndDetails",
    icon: CircleUserRound,
    isActive: (pathname) =>
      pathname === "/settings" || pathname.startsWith("/settings/profile"),
  },
  {
    to: "/settings/security",
    label: "security",
    icon: ShieldCheck,
    isActive: (pathname) => pathname.startsWith("/settings/security"),
  },
];

export function AccountCenterLayout() {
  const signOut = useSignOut();
  const t = useWords();
  const pathname = useRouterState({
    select: (state) => state.location.pathname,
  });

  return (
    <div className="studio-page">
      <div className="studio-shell">
        <div className="grid grid-cols-[minmax(0,1fr)] gap-8 lg:grid-cols-[300px_minmax(0,1fr)] lg:gap-16">
          <nav
            aria-label={t("center")}
            className="min-w-0 lg:sticky lg:top-10 lg:self-start"
          >
            <div className="hidden flex-col gap-3 lg:flex">
              <Link
                to="/"
                className="flex w-fit items-center gap-2.5 transition-opacity hover:opacity-80"
              >
                <StudioMark size={28} />
                <span className="text-sm font-semibold tracking-tight">
                  {studioSite.name}
                </span>
              </Link>
              <h2 className="studio-heading mt-2">{t("center")}</h2>
              <p className="text-secondary text-sm leading-relaxed">
                {t("nav.lead")}
              </p>
              <a
                href="https://shikanime.studio"
                className="text-accent w-fit text-sm font-semibold hover:underline"
              >
                {t("nav.learnMore")}
              </a>
            </div>

            <p className="studio-heading mb-3 text-xl lg:hidden">
              {t("center")}
            </p>

            <div className="mt-0 lg:mt-8">
              <p className="studio-label hidden pb-3 lg:block">
                {t("nav.settings")}
              </p>
              <ul className="flex flex-wrap gap-2 pb-1 lg:flex-col lg:flex-nowrap lg:gap-0.5 lg:pb-0">
                {NAV_ITEMS.map((item) => {
                  const active = item.isActive(pathname);
                  return (
                    <li key={item.to} className="shrink-0 lg:shrink">
                      <Link
                        to={item.to}
                        aria-current={active ? "page" : undefined}
                        className={
                          active
                            ? "nav-current flex items-center gap-3 px-3.5 py-2.5 text-sm font-medium lg:w-full"
                            : "text-secondary hover:text-primary flex items-center gap-3 px-3.5 py-2.5 text-sm transition-colors lg:w-full"
                        }
                      >
                        <item.icon
                          size={18}
                          aria-hidden
                          className={active ? "" : "text-secondary"}
                        />
                        <span className="whitespace-nowrap">
                          {t(item.label)}
                        </span>
                      </Link>
                    </li>
                  );
                })}
                <li className="shrink-0 lg:mt-6 lg:shrink lg:border-t lg:border-border lg:pt-4">
                  <button
                    type="button"
                    onClick={() => void signOut()}
                    className="text-secondary hover:text-primary flex items-center gap-3 px-3.5 py-2.5 text-left text-sm font-medium transition-colors lg:w-full"
                  >
                    <LogOut size={18} aria-hidden className="text-secondary" />
                    <span className="whitespace-nowrap">
                      {t("nav.signOut")}
                    </span>
                  </button>
                </li>
              </ul>
            </div>
          </nav>

          <div className="min-w-0">
            <Outlet />
          </div>
        </div>
      </div>
    </div>
  );
}
