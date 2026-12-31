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
import { currentLanguage } from "@shikanime-studio/design/i18n";
import { pageHead } from "@shikanime-studio/foundation/head";
import { TicketState, Whose } from "@shikanime-studio/support-sdk/contract";
import { createFileRoute, Outlet, useMatchRoute } from "@tanstack/react-router";
import { Schema } from "effect";
import { TicketList } from "../components/tickets/TicketList";
import { useWords, wordIn } from "../i18n/messages";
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
  head: () => pageHead(wordIn(currentLanguage(), "inbox.title"), "Support"),
});

/**
 * Everyone's tickets, and beside them the one that is open. On a phone, there
 * is one or the other. The server says who may read them.
 */
function Inbox() {
  const isOpen = useMatchRoute()({ to: "/inbox/$id" }) !== false;
  return (
    <>
      <Path isOpen={isOpen} />
      <PageShell>
        <div className="grid items-start grid-cols-[minmax(0,1fr)] gap-8 lg:grid-cols-[24rem_minmax(0,1fr)]">
          <Tickets isBeside={isOpen} />
          <Outlet />
        </div>
      </PageShell>
    </>
  );
}

function Path({ isOpen }: { isOpen: boolean }) {
  const t = useWords();
  const home = { href: "/", label: t("app.title") };
  const inbox = { href: "/inbox", label: t("inbox.title") };
  return (
    <StudioPath
      current={isOpen ? t("ticket.one") : inbox.label}
      levels={isOpen ? [home, inbox] : [home]}
    />
  );
}

/** The list, and which tickets it shows. A phone hides it beside an open one. */
function Tickets({ isBeside }: { isBeside: boolean }) {
  const t = useWords();
  const { show = "open", whose = "anyone" } = Route.useSearch();
  return (
    <section
      className={`flex-col gap-4 lg:flex ${isBeside ? "hidden" : "flex"}`}
    >
      <h1 className="studio-title">{t("inbox.title")}</h1>
      <StateFilter show={show} />
      <HelperFilter whose={whose} />
      <TicketList
        as="helper"
        found={useAtomValue(ticketsAtom({ state: show, whose }))}
        none={t(`inbox.none.${show}`)}
      />
    </section>
  );
}

function StateFilter({ show }: { show: TicketStateType }) {
  const t = useWords();
  const navigate = Route.useNavigate();
  const choose = (next: string) => {
    const chosen = isState(next) && next !== "open" ? next : undefined;
    void navigate({
      search: (was) => ({ ...was, show: chosen }),
      replace: true,
    });
  };
  return (
    <SegmentedControl
      label={t("inbox.show")}
      layout="fill"
      onChange={choose}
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
  );
}

function HelperFilter({ whose }: { whose: WhoseType }) {
  const t = useWords();
  const navigate = Route.useNavigate();
  const choose = (next: string) => {
    const chosen = isWhose(next) && next !== "anyone" ? next : undefined;
    void navigate({
      search: (was) => ({ ...was, whose: chosen }),
      replace: true,
    });
  };
  return (
    <Selector
      label={t("ticket.helper")}
      onChange={choose}
      options={Whose.literals.map((value) => ({
        label: t(`inbox.whose.${value}`),
        value,
      }))}
      value={whose}
      width="100%"
    />
  );
}
