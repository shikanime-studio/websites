import type { ISODateTimeString } from "@astryxdesign/core/DateTimeInput";
import type { Plan } from "../../lib/types";
import type { WindowValue } from "./WindowFields";
import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { CheckboxInput } from "@astryxdesign/core/CheckboxInput";
import { DateTimeInput } from "@astryxdesign/core/DateTimeInput";
import { useLocale } from "@astryxdesign/core/i18n";
import { MoreMenu } from "@astryxdesign/core/MoreMenu";
import { useToast } from "@astryxdesign/core/Toast";
import { useAtomSet } from "@effect/atom-react";
import { refusalOf } from "@shikanime-studio/app/auth-words";
import { useOnlineOnly } from "@shikanime-studio/app/use-online-only";
import { useRouter } from "@tanstack/react-router";
import { Cause, Exit } from "effect";
import { useCallback, useEffect, useState } from "react";
import { useWords } from "../../i18n/messages";
import { authClient } from "../../lib/auth-client";
import {
  formatDay,
  formatDuration,
  formatInterval,
  formatTime,
} from "../../lib/format";
import { useChange } from "../../lib/outbox";
import {
  buildDays,
  canPlan,
  findOpenings,
  firstWindow,
} from "../../lib/planner/planner";
import { dateRange, instantAt } from "../../lib/planner/zone";
import { EVENTS_SCOPE, FREE_BUSY_SCOPE } from "../../lib/scopes";
import { Client } from "../../rpc/client";
import { NotOffered } from "../../rpc/contract";
import { Panel } from "../Panel";
import { AvailabilityGrid } from "./AvailabilityGrid";
import { WindowFields } from "./WindowFields";

/** What is listed before asking for other days makes more sense. */
const MOST_OPENINGS = 4;

/** Finding a date, for those who take part. */
export function Planner({ plan, token }: { plan: Plan; token: string }) {
  if (!canPlan(plan)) return null;
  if (!plan.windowStart) return <StartPlanning plan={plan} token={token} />;
  return (
    <OpenPlanner plan={plan} token={token} windowStart={plan.windowStart} />
  );
}

/** Calls the server, and shows what went wrong. */
function usePlanCalls(token: string) {
  const t = useWords();
  const toast = useToast();
  const router = useRouter();
  const [isBusy, setIsBusy] = useState(false);
  const keys = [{ plan: [token] }, "sorties"];
  const perform = useChange();
  const chooseDate = useAtomSet(Client.mutation("chooseDate"), {
    mode: "promiseExit",
  });
  const settle = async <A,>(
    call: Promise<Exit.Exit<A, unknown>>,
  ): Promise<A | null> => {
    setIsBusy(true);
    const exit = await call;
    setIsBusy(false);
    if (Exit.isFailure(exit)) {
      toast({
        body: t(
          Cause.squash(exit.cause) instanceof NotOffered
            ? "plan.notOffered"
            : "plan.failed",
        ),
        type: "error",
      });
      return null;
    }
    // The page around has the date too, from its loader.
    await router.invalidate();
    return exit.value;
  };
  return {
    isBusy,
    saveWindow: (window: WindowValue) =>
      settle(perform({ _tag: "setWindow", token, ...window })),
    choose: async (startsAt: number, writeEvent: boolean) => {
      const answer = await settle(
        chooseDate({
          payload: { token, startsAt, writeEvent },
          reactivityKeys: keys,
        }),
      );
      if (!answer) return;
      toast({
        body: t(
          {
            none: "plan.done" as const,
            written: "plan.doneEvent" as const,
            failed: "plan.doneNoEvent" as const,
          }[answer.event],
        ),
        type: answer.event === "failed" ? "error" : "info",
      });
      if (answer.leftEvent) toast({ body: t("plan.leftEvent"), type: "info" });
    },
  };
}

function StartPlanning({ plan, token }: { plan: Plan; token: string }) {
  const t = useWords();
  const [isOpen, setIsOpen] = useState(false);
  const [initial] = useState(() => firstWindow(plan.timezone, Date.now()));
  return (
    <Panel label={t("plan.title")}>
      {isOpen ? (
        <WindowForm initial={initial} token={token} />
      ) : (
        <div>
          <Button
            label={t("plan.start")}
            onClick={() => {
              setIsOpen(true);
            }}
            variant="secondary"
          />
        </div>
      )}
    </Panel>
  );
}

function WindowForm({
  initial,
  token,
  onSaved,
}: {
  initial: WindowValue;
  token: string;
  onSaved?: () => void;
}) {
  const t = useWords();
  const { isBusy, saveWindow } = usePlanCalls(token);
  const [value, setValue] = useState(initial);
  return (
    <form
      className="flex flex-col items-start gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        void saveWindow(value).then((saved) => {
          if (saved !== null) onSaved?.();
        });
      }}
    >
      <WindowFields onChange={setValue} value={value} />
      <Button
        isLoading={isBusy}
        label={t("plan.saveWindow")}
        type="submit"
        variant="secondary"
      />
    </form>
  );
}

function connectGoogle(scopes: string[]) {
  return authClient.linkSocial({
    provider: "google",
    scopes,
    callbackURL: window.location.pathname,
    errorCallbackURL: window.location.pathname,
  });
}

function OpenPlanner({
  plan,
  token,
  windowStart,
}: {
  plan: Plan;
  token: string;
  windowStart: string;
}) {
  const t = useWords();
  const lang = useLocale();
  const toast = useToast();
  const isOwner = plan.viewer === "owner";
  const onlineOnly = useOnlineOnly();
  const { isBusy, choose } = usePlanCalls(token);
  const refreshPlan = useAtomSet(Client.mutation("refreshPlan"), {
    mode: "promiseExit",
  });
  const [isReading, setIsReading] = useState(false);
  const [isChanging, setIsChanging] = useState(false);
  const [writeEvent, setWriteEvent] = useState(false);
  const [own, setOwn] = useState<ISODateTimeString>();
  // The page is redrawn when a calendar is read, which is often enough.
  const [now] = useState(() => Date.now());

  const load = useCallback(
    (force: boolean) =>
      refreshPlan({
        payload: { token, force },
        reactivityKeys: [{ plan: [token] }],
      }),
    [refreshPlan, token],
  );
  const { windowDays, durationMinutes } = plan;
  useEffect(() => {
    void load(false);
  }, [load, windowStart, windowDays, durationMinutes]);

  async function readAgain() {
    setIsReading(true);
    await load(true);
    setIsReading(false);
  }

  const people = plan.people.filter((person) => person.calendar === "read");
  const days = buildDays({
    start: windowStart,
    days: windowDays,
    timeZone: plan.timezone,
    people,
  });
  const openings = findOpenings({
    days,
    people,
    durationMinutes,
    notBefore: now,
  });
  const chosenAt = plan.shootingDate?.includes("T")
    ? instantAt(plan.shootingDate, plan.timezone)
    : null;
  const chosen =
    chosenAt === null
      ? null
      : { startsAt: chosenAt, endsAt: chosenAt + durationMinutes * 60_000 };
  const clashes = plan.people.flatMap((person) =>
    person.clashes.map((clash) =>
      t("plan.clash", {
        name: person.name,
        time: formatInterval(clash, plan.timezone, lang),
      }),
    ),
  );
  const me = plan.people.find((person) => person.isMe);
  const connect = (scopes: string[]) =>
    connectGoogle(scopes).then(({ error }) => {
      if (!error) return;
      const body = refusalOf(error, t("plan.connectFailed"));
      toast({ body, type: "error" });
    });

  return (
    <Panel
      aside={
        <MoreMenu
          alignment="end"
          items={[
            {
              label: t(isReading ? "plan.reading" : "plan.refresh"),
              isDisabled: isReading || onlineOnly.isDisabled === true,
              onClick: () => {
                void readAgain();
              },
            },
            ...(isOwner
              ? [
                  {
                    label: t("plan.changeWindow"),
                    onClick: () => {
                      setIsChanging((current) => !current);
                    },
                  },
                ]
              : []),
            ...(isOwner && !plan.canWriteEvent
              ? [
                  {
                    label: t("plan.allowEvent"),
                    onClick: () => {
                      void connect([FREE_BUSY_SCOPE, EVENTS_SCOPE]);
                    },
                  },
                ]
              : []),
          ]}
          label={t("plan.menu")}
          size="sm"
        />
      }
      label={t("plan.title")}
    >
      <p className="text-secondary text-sm">
        {t("plan.window", {
          from: formatDay(windowStart, lang),
          to: formatDay(
            dateRange(windowStart, windowDays).at(-1) ?? windowStart,
            lang,
          ),
          duration: formatDuration(durationMinutes, lang),
        })}
      </p>
      {isChanging ? (
        <WindowForm
          initial={{ windowStart, windowDays, durationMinutes }}
          onSaved={() => {
            setIsChanging(false);
          }}
          token={token}
        />
      ) : null}
      {clashes.length > 0 ? (
        <Banner
          description={clashes.join(" · ")}
          status="warning"
          title={t("plan.clashTitle")}
        />
      ) : null}

      <dl className="studio-readout">
        {plan.people.map((person) => (
          <div key={person.id}>
            <dt className="flex min-w-0 items-center gap-2">
              <span
                className={
                  person.calendar === "read"
                    ? "studio-led"
                    : "studio-led studio-led--off"
                }
              />
              <span className="truncate normal-case">{person.name}</span>
            </dt>
            <dd>{t(`plan.state.${person.calendar}`)}</dd>
          </div>
        ))}
        {plan.guests.map((guest) => (
          <div key={guest.email}>
            <dt className="flex min-w-0 items-center gap-2">
              <span className="studio-led studio-led--off" />
              <span className="truncate normal-case">
                {guest.name || guest.email}
              </span>
            </dt>
            <dd>{t("plan.state.invited")}</dd>
          </div>
        ))}
      </dl>

      {me?.calendar === "unshared" || me?.calendar === "failed" ? (
        <div className="flex flex-col items-start gap-2">
          <Button
            clickAction={() => connect([FREE_BUSY_SCOPE])}
            label={t("plan.connect")}
            variant="secondary"
          />
          <p className="text-secondary text-sm">{t("plan.connectHint")}</p>
        </div>
      ) : null}

      {people.length === 0 ? (
        <p className="text-secondary border-border border border-dashed p-6 text-sm">
          {t("plan.noneRead")}
        </p>
      ) : (
        <>
          <AvailabilityGrid
            chosen={chosen}
            days={days}
            now={now}
            people={people}
          />
          <div className="flex flex-col gap-1">
            <h3 className="studio-label">{t("plan.openings")}</h3>
            <p className="text-secondary text-sm">
              {t("plan.readCount", {
                read: String(people.length),
                total: String(plan.people.length + plan.guests.length),
              })}
            </p>
          </div>
          {openings.length === 0 ? (
            <p className="text-sm">{t("plan.noOpening")}</p>
          ) : (
            <ul className="border-border border-t">
              {openings.slice(0, MOST_OPENINGS).map((opening) => (
                <li
                  className="border-border flex items-center justify-between gap-3 border-b py-2"
                  key={opening.startsAt}
                >
                  <span className="min-w-0 text-sm">
                    {formatInterval(opening, plan.timezone, lang)}
                    {opening.freeUntil > opening.endsAt ? (
                      <span className="text-secondary">
                        {" · "}
                        {t("plan.freeUntil", {
                          time: formatTime(
                            opening.freeUntil,
                            plan.timezone,
                            lang,
                          ),
                        })}
                      </span>
                    ) : null}
                  </span>
                  {opening.startsAt === chosenAt ? (
                    <span className="studio-label flex items-center gap-2">
                      <span className="studio-led" />
                      {t("plan.chosen")}
                    </span>
                  ) : isOwner ? (
                    <Button
                      isDisabled={isBusy}
                      label={t("plan.choose")}
                      onClick={() => {
                        void choose(
                          opening.startsAt,
                          plan.canWriteEvent && writeEvent,
                        );
                      }}
                      size="sm"
                      variant="secondary"
                      {...onlineOnly}
                    />
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </>
      )}

      {isOwner ? (
        <>
          <div className="flex flex-wrap items-end gap-3">
            <DateTimeInput
              hourFormat="24h"
              label={t("plan.own")}
              onChange={setOwn}
              timeIncrement={15}
              {...(own ? { value: own } : {})}
            />
            {own ? (
              <Button
                isLoading={isBusy}
                label={t("plan.setOwn")}
                onClick={() => {
                  void choose(
                    instantAt(own.slice(0, 16), plan.timezone),
                    plan.canWriteEvent && writeEvent,
                  );
                }}
                variant="secondary"
                {...onlineOnly}
              />
            ) : null}
          </div>
          {plan.canWriteEvent ? (
            <CheckboxInput
              label={t("plan.writeEvent")}
              onChange={setWriteEvent}
              value={writeEvent}
            />
          ) : null}
        </>
      ) : null}
      {plan.eventLink ? (
        <div>
          <Button
            href={plan.eventLink}
            label={t("plan.openEvent")}
            rel="noopener noreferrer"
            size="sm"
            target="_blank"
            variant="ghost"
          />
        </div>
      ) : null}
    </Panel>
  );
}
