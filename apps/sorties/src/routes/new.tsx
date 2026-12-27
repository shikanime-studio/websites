import type { ISODateTimeString } from "@astryxdesign/core/DateTimeInput";
import type { SortieDraft } from "../lib/draft";
import type { SortieKind } from "../lib/sortie/sortie";
import { Button } from "@astryxdesign/core/Button";
import { DateTimeInput } from "@astryxdesign/core/DateTimeInput";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import {
  SegmentedControl,
  SegmentedControlItem,
} from "@astryxdesign/core/SegmentedControl";
import { TextArea } from "@astryxdesign/core/TextArea";
import { TextInput } from "@astryxdesign/core/TextInput";
import { useToast } from "@astryxdesign/core/Toast";
import { useAtom, useAtomSet, useAtomValue } from "@effect/atom-react";
import { useStudioUser } from "@shikanime-studio/app/auth/client";
import { PageShell } from "@shikanime-studio/design";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Cause, Exit } from "effect";
import { getOrElse } from "effect/reactivity/AsyncResult";
import { useState, useSyncExternalStore } from "react";
import { CastEditor } from "../components/cast/CastEditor";
import { CharacterPicker } from "../components/cast/CharacterPicker";
import { Panel } from "../components/Panel";
import { WindowFields } from "../components/planner/WindowFields";
import { SignInButton } from "../components/SignInButton";
import { LocationField } from "../components/sortie/LocationField";
import { useWords } from "../i18n/messages";
import { flagsAtom } from "../lib/atoms";
import { normalizeCast, normalizeCharacters } from "../lib/cast";
import { EMPTY_SORTIE, sortieDraftAtom } from "../lib/draft";
import { firstWindow } from "../lib/planner/planner";
import { parseInviteeInput } from "../lib/sortie/sharing";
import { Client } from "../rpc/client";
import { ApiError } from "../rpc/contract";

const SAMPLE_EMAIL = "photographer@example.com";

export const Route = createFileRoute("/new")({
  component: NewSortiePage,
});

const EMAIL = /^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+$/;

const STUDIO_ZONE = "Europe/Paris";
const never = () => () => {};

/** The timezone of the device: a sortie is mostly near who plans it. */
function useTimeZone(): string {
  return useSyncExternalStore(
    never,
    () => Intl.DateTimeFormat().resolvedOptions().timeZone || STUDIO_ZONE,
    () => STUDIO_ZONE,
  );
}

function NewSortiePage() {
  const t = useWords();
  const user = useStudioUser();
  if (user === null) {
    return (
      <PageShell>
        <EmptyState
          actions={<SignInButton callbackURL="/new" size="md" />}
          headingLevel={1}
          title={t("form.signIn")}
        />
      </PageShell>
    );
  }
  return <NewSortieForm />;
}

function NewSortieForm() {
  const t = useWords();
  const navigate = useNavigate();
  const toast = useToast();
  const createSortie = useAtomSet(Client.mutation("createSortie"), {
    mode: "promiseExit",
  });
  const timezone = useTimeZone();
  const flags = getOrElse(useAtomValue(flagsAtom), () => null);

  const [draft, setDraft] = useAtom(sortieDraftAtom);
  // Answers that come late, like an address, change the draft as it is then.
  const change = (patch: Partial<SortieDraft>) => {
    setDraft((current) => ({ ...current, ...patch }));
  };
  const { kind, title, description, knowsDate, guests, photographerEmail } =
    draft;
  const date = draft.date as ISODateTimeString | null;
  const [firstDays] = useState(() => firstWindow(STUDIO_ZONE, Date.now()));
  const days = draft.days ?? firstDays;
  const { location } = draft;
  const [isAttempted, setIsAttempted] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const isShoot = kind === "shoot";
  const email = isShoot ? photographerEmail.trim() : "";
  const titleError = title.trim() === "" ? t("form.fieldRequired") : null;
  const emailError =
    email && !EMAIL.test(email) ? t("form.emailInvalid") : null;
  const refuse = (body: string) => {
    toast({ body, type: "error" });
  };

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setIsAttempted(true);
    if (titleError || emailError) return;
    if (location.text.trim() && !location.place) {
      refuse(t("form.pickPlace"));
      return;
    }
    const { invitees, invalid } = parseInviteeInput(guests);
    if (invalid.length > 0) {
      refuse(t("form.guestsInvalid", { list: invalid.join(", ") }));
      return;
    }
    const people = isShoot ? normalizeCharacters([...draft.characters]) : [];
    setIsSubmitting(true);
    const exit = await createSortie({
      payload: {
        kind,
        title,
        description,
        ...(email ? { photographerEmail: email } : {}),
        // One line to search and list it by. The characters are kept apart.
        characterName: people
          .map(({ name, series }) => (series ? `${name} — ${series}` : name))
          .join(", ")
          .slice(0, 120),
        characters: people,
        cast: isShoot ? normalizeCast([...draft.cast]) : [],
        ...(knowsDate
          ? date
            ? { shootingDate: date.slice(0, 16) }
            : {}
          : { window: days }),
        locationName: location.place?.label ?? "",
        locationQuery: location.place?.label ?? "",
        locationLat: location.place?.lat ?? undefined,
        locationLng: location.place?.lon ?? undefined,
        timezone,
        invitees,
      },
      reactivityKeys: ["sorties"],
    });
    setIsSubmitting(false);
    if (Exit.isFailure(exit)) {
      const error = Cause.squash(exit.cause);
      refuse(
        error instanceof ApiError ? error.message : t("form.createFailed"),
      );
      return;
    }
    setDraft(EMPTY_SORTIE);
    await navigate({
      to: "/s/$token",
      params: { token: exit.value.shareToken },
      search: {},
    });
  }

  return (
    <PageShell>
      <header className="flex flex-col gap-3">
        <h1 className="studio-title">{t("form.title")}</h1>
        <p className="text-secondary studio-measure">{t("form.intro")}</p>
      </header>
      <form className="flex max-w-3xl flex-col gap-6" onSubmit={submit}>
        <Panel label={t("form.kind")}>
          <div>
            <SegmentedControl
              label={t("form.kind")}
              onChange={(value) => {
                change({ kind: value as SortieKind });
              }}
              value={kind}
            >
              <SegmentedControlItem label={t("kind.shoot")} value="shoot" />
              <SegmentedControlItem label={t("kind.outing")} value="outing" />
            </SegmentedControl>
          </div>
          <TextInput
            isRequired
            label={t("form.fieldTitle")}
            onChange={(title) => {
              change({ title });
            }}
            placeholder={t("form.fieldTitlePlaceholder")}
            {...(isAttempted && titleError
              ? { status: { type: "error" as const, message: titleError } }
              : {})}
            value={title}
          />
          <TextArea
            isOptional
            label={t("form.fieldNotes")}
            onChange={(description) => {
              change({ description });
            }}
            placeholder={t("form.fieldNotesPlaceholder")}
            rows={4}
            value={description}
          />
        </Panel>

        <Panel label={t("form.sectionWhen")}>
          <div>
            <SegmentedControl
              label={t("form.dateMode")}
              onChange={(value) => {
                change({ knowsDate: value === "known" });
              }}
              value={knowsDate ? "known" : "together"}
            >
              <SegmentedControlItem
                label={t("form.dateTogether")}
                value="together"
              />
              <SegmentedControlItem label={t("form.dateKnown")} value="known" />
            </SegmentedControl>
          </div>
          {knowsDate ? (
            <DateTimeInput
              hourFormat="24h"
              isOptional
              label={t("form.fieldDate")}
              onChange={(date) => {
                change({ date: date ?? null });
              }}
              timeIncrement={15}
              timeOptionInterval={15}
              {...(date ? { value: date } : {})}
            />
          ) : (
            <WindowFields
              onChange={(days) => {
                change({ days });
              }}
              value={days}
            />
          )}
          <LocationField
            // eslint-disable-next-line dot-notation -- index signature access required by TS4111
            interactivePin={flags?.["placePin"] ?? true}
            onChange={(location) => {
              change({ location });
            }}
            value={location}
          />
        </Panel>

        <Panel label={t("form.sectionPeople")}>
          <TextArea
            description={t("form.guestsHint")}
            isOptional
            label={t("form.guests")}
            onChange={(guests) => {
              change({ guests });
            }}
            placeholder={"Aiko <aiko@example.com>\nren@example.com"}
            rows={3}
            value={guests}
          />
          {isShoot ? (
            <>
              <TextInput
                description={t("form.fieldPhotographerHint")}
                isOptional
                label={t("form.fieldPhotographer")}
                onChange={(photographerEmail) => {
                  change({ photographerEmail });
                }}
                placeholder={SAMPLE_EMAIL}
                {...(isAttempted && emailError
                  ? { status: { type: "error" as const, message: emailError } }
                  : {})}
                type="email"
                value={photographerEmail}
              />
              <CharacterPicker
                onChange={(characters) => {
                  change({ characters });
                }}
                value={[...draft.characters]}
              />
              <h3 className="studio-label">{t("people.cast")}</h3>
              <CastEditor
                onChange={(cast) => {
                  change({ cast });
                }}
                value={[...draft.cast]}
              />
            </>
          ) : null}
        </Panel>

        <div>
          <Button
            isLoading={isSubmitting}
            label={isSubmitting ? t("form.sending") : t("form.submit")}
            size="lg"
            type="submit"
            variant="primary"
          />
        </div>
      </form>
    </PageShell>
  );
}
