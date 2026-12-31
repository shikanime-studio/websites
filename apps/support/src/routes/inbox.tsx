import type {
  TicketStateType,
  WhoseType,
} from "@shikanime-studio/support-sdk/contract";
import {
  SegmentedControl,
  SegmentedControlItem,
} from "@astryxdesign/core/SegmentedControl";
import { Selector } from "@astryxdesign/core/Selector";
import { useAtomValue } from "@effect/atom-react";
import { PageShell, StudioPath } from "@shikanime-studio/design";
import { TicketState, Whose } from "@shikanime-studio/support-sdk/contract";
import { createFileRoute, Outlet, useMatchRoute } from "@tanstack/react-router";
import { Schema } from "effect";
import { TicketList } from "../components/tickets/TicketList";
import { useWords } from "../i18n/messages";
import { ticketsAtom } from "../rpc/client";

const isState = Schema.is(TicketState);
const isWhose = Schema.is(Whose);

export const Route = createFileRoute("/inbox")({
  validateSearch: ({
    show,
    whose,
  }): {
    show?: TicketStateType | undefined;
    whose?: WhoseType | undefined;
  } => ({
    ...(isState(show) && show !== "open" ? { show } : {}),
    ...(isWhose(whose) && whose !== "anyone" ? { whose } : {}),
  }),
  // Read with the cookies of the browser.
  ssr: "data-only",
  component: Inbox,
});

/**
 * Everyone's tickets, and beside them the one that is open. On a phone, there
 * is one or the other. The server says who may read them.
 */
function Inbox() {
  const t = useWords();
  const { show = "open", whose = "anyone" } = Route.useSearch();
  const navigate = Route.useNavigate();
  const isOpen = useMatchRoute()({ to: "/inbox/$id" }) !== false;
  const home = { href: "/", label: t("app.title") };
  return (
    <>
      <StudioPath
        current={isOpen ? t("ticket.one") : t("inbox.title")}
        levels={
          isOpen ? [home, { href: "/inbox", label: t("inbox.title") }] : [home]
        }
      />
      <PageShell>
        <div className="grid items-start grid-cols-[minmax(0,1fr)] gap-8 lg:grid-cols-[24rem_minmax(0,1fr)]">
          <section
            className={`flex-col gap-4 lg:flex ${isOpen ? "hidden" : "flex"}`}
          >
            <h1 className="studio-title">{t("inbox.title")}</h1>
            <SegmentedControl
              label={t("inbox.show")}
              layout="fill"
              onChange={(next) =>
                void navigate({
                  search: (was) => ({
                    ...was,
                    show: isState(next) && next !== "open" ? next : undefined,
                  }),
                  replace: true,
                })
              }
              value={show}
            >
              {TicketState.literals.map((state) => (
                <SegmentedControlItem
                  key={state}
                  label={t(`state.helper.${state}`)}
                  value={state}
                />
              ))}
            </SegmentedControl>
            <Selector
              label={t("ticket.helper")}
              onChange={(next) =>
                void navigate({
                  search: (was) => ({
                    ...was,
                    whose:
                      isWhose(next) && next !== "anyone" ? next : undefined,
                  }),
                  replace: true,
                })
              }
              options={Whose.literals.map((value) => ({
                label: t(`inbox.whose.${value}`),
                value,
              }))}
              value={whose}
              width="100%"
            />
            <TicketList
              as="helper"
              found={useAtomValue(ticketsAtom({ state: show, whose }))}
              none={t(`inbox.none.${show}`)}
            />
          </section>
          <Outlet />
        </div>
      </PageShell>
    </>
  );
}
