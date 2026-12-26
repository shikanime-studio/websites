import type { ISODateTimeString } from "@astryxdesign/core/DateTimeInput";
import type { CastDraft } from "../components/CastEditor";
import type { LocationValue } from "../components/LocationField";
import type { CharacterEntry } from "../lib/cast";
import type { SortieKind } from "../lib/sortie";
import { Button } from "@astryxdesign/core/Button";
import { DateTimeInput } from "@astryxdesign/core/DateTimeInput";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { useTranslator } from "@astryxdesign/core/i18n";
import {
  SegmentedControl,
  SegmentedControlItem,
} from "@astryxdesign/core/SegmentedControl";
import { TextArea } from "@astryxdesign/core/TextArea";
import { TextInput } from "@astryxdesign/core/TextInput";
import { useToast } from "@astryxdesign/core/Toast";
import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { PageShell } from "@shikanime-studio/design";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Cause, Exit } from "effect";
import { getOrElse, isSuccess } from "effect/reactivity/AsyncResult";
import { useState, useSyncExternalStore } from "react";
import { CastEditor } from "../components/CastEditor";
import { CharacterPicker } from "../components/CharacterPicker";
import { LocationField } from "../components/LocationField";
import { Panel } from "../components/Panel";
import { SignInButton } from "../components/SignInButton";
import { WindowFields } from "../components/WindowFields";
import { flagsAtom, sessionAtom } from "../lib/atoms";
import { normalizeCast, normalizeCharacters } from "../lib/cast";
import { firstWindow } from "../lib/planner";
import { parseInviteeInput } from "../lib/sharing";
import { Client } from "../rpc/client";
import { ApiError } from "../rpc/contract";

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
  const t = useTranslator();
  const session = useAtomValue(sessionAtom);
  if (isSuccess(session) && !session.value) {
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
  const t = useTranslator();
  const navigate = useNavigate();
  const toast = useToast();
  const createSortie = useAtomSet(Client.mutation("createSortie"), {
    mode: "promiseExit",
  });
  const timezone = useTimeZone();
  const flags = getOrElse(useAtomValue(flagsAtom), () => null);

  const [kind, setKind] = useState<SortieKind>("shoot");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [knowsDate, setKnowsDate] = useState(false);
  const [date, setDate] = useState<ISODateTimeString>();
  const [days, setDays] = useState(() => firstWindow(STUDIO_ZONE, Date.now()));
  const [location, setLocation] = useState<LocationValue>({
    text: "",
    place: null,
  });
  const [guests, setGuests] = useState("");
  const [photographerEmail, setPhotographerEmail] = useState("");
  const [characters, setCharacters] = useState<CharacterEntry[]>([]);
  const [cast, setCast] = useState<CastDraft[]>([]);
  const [isAttempted, setIsAttempted] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const isShoot = kind === "shoot";
  const email = isShoot ? photographerEmail.trim() : "";
  const titleError = title.trim() === "" ? t("form.fieldRequired") : null;
  const emailError = email && !EMAIL.test(email) ? t("form.emailInvalid") : null;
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
    const people = isShoot ? normalizeCharacters(characters) : [];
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
        cast: isShoot ? normalizeCast(cast) : [],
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
      refuse(error instanceof ApiError ? error.message : t("form.createFailed"));
      return;
    }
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
                setKind(value as SortieKind);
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
            onChange={setTitle}
            placeholder={t("form.fieldTitlePlaceholder")}
            {...(isAttempted && titleError
              ? { status: { type: "error" as const, message: titleError } }
              : {})}
            value={title}
          />
          <TextArea
            isOptional
            label={t("form.fieldNotes")}
            onChange={setDescription}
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
                setKnowsDate(value === "known");
              }}
              value={knowsDate ? "known" : "together"}
            >
              <SegmentedControlItem
                label={t("form.dateTogether")}
                value="together"
              />
              <SegmentedControlItem
                label={t("form.dateKnown")}
                value="known"
              />
            </SegmentedControl>
          </div>
          {knowsDate ? (
            <DateTimeInput
              hourFormat="24h"
              isOptional
              label={t("form.fieldDate")}
              onChange={setDate}
              timeIncrement={15}
              timeOptionInterval={15}
              {...(date ? { value: date } : {})}
            />
          ) : (
            <WindowFields onChange={setDays} value={days} />
          )}
          <LocationField
            // eslint-disable-next-line dot-notation -- index signature access required by TS4111
            interactivePin={flags?.["placePin"] ?? true}
            onChange={setLocation}
            value={location}
          />
        </Panel>

        <Panel label={t("form.sectionPeople")}>
          <TextArea
            description={t("form.guestsHint")}
            isOptional
            label={t("form.guests")}
            onChange={setGuests}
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
                onChange={setPhotographerEmail}
                placeholder="photographer@example.com"
                {...(isAttempted && emailError
                  ? { status: { type: "error" as const, message: emailError } }
                  : {})}
                type="email"
                value={photographerEmail}
              />
              <CharacterPicker onChange={setCharacters} value={characters} />
              <h3 className="studio-label">{t("people.cast")}</h3>
              <CastEditor onChange={setCast} value={cast} />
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
