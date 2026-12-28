import type { ISODateTimeString } from "@astryxdesign/core/DateTimeInput";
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
import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { useStudioUser } from "@shikanime-studio/app/auth/client";
import { PageShell } from "@shikanime-studio/design";
import { createFileRoute } from "@tanstack/react-router";
import { getOrElse } from "effect/reactivity/AsyncResult";
import { useEffect } from "react";
import { CastEditor } from "../components/cast/CastEditor";
import { CharacterPicker } from "../components/cast/CharacterPicker";
import { Panel } from "../components/Panel";
import { WindowFields } from "../components/planner/WindowFields";
import { SignInButton } from "../components/SignInButton";
import { LocationField } from "../components/sortie/LocationField";
import { SortiePath } from "../components/SortiePath";
import { useNewSortie } from "../hooks/useNewSortie";
import { useWords } from "../i18n/messages";
import { flagsAtom } from "../lib/atoms";
import { sortieDraftAtom } from "../lib/draft";
import { isKind } from "../lib/sortie/sortie";

const SAMPLE_EMAIL = "photographer@example.com";

export const Route = createFileRoute("/new")({
  // A link can say what it is for, as "Request a shoot" does.
  validateSearch: (search: { kind?: unknown }): { kind?: SortieKind } =>
    isKind(search.kind) ? { kind: search.kind } : {},
  component: NewSortiePage,
});

function NewSortiePage() {
  const t = useWords();
  const user = useStudioUser();
  const { kind } = Route.useSearch();
  if (user === null) {
    return (
      <PageShell>
        <EmptyState
          actions={
            <SignInButton
              callbackURL={kind ? `/new?kind=${kind}` : "/new"}
              size="md"
            />
          }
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
  const flags = getOrElse(useAtomValue(flagsAtom), () => null);
  const setDraft = useAtomSet(sortieDraftAtom);
  const { draft, change, days, faults, statusOf, isSubmitting, submit } =
    useNewSortie();
  const { kind, title, description, knowsDate, guests, photographerEmail } =
    draft;
  const date = draft.date as ISODateTimeString | null;
  const { location } = draft;
  const isShoot = kind === "shoot";
  const { kind: asked } = Route.useSearch();
  const navigate = Route.useNavigate();
  useEffect(() => {
    if (!asked) return;
    setDraft((current) => ({ ...current, kind: asked }));
    // Said once: what is chosen after that stays, also after a refresh.
    void navigate({ search: {}, replace: true });
  }, [asked, navigate, setDraft]);

  return (
    <>
      <SortiePath current={t("form.title")} />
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
                <SegmentedControlItem label={t("kind.outing")} value="outing" />
                <SegmentedControlItem label={t("kind.shoot")} value="shoot" />
              </SegmentedControl>
            </div>
            <TextInput
              isRequired
              label={t("form.fieldTitle")}
              onChange={(title) => {
                change({ title });
              }}
              placeholder={t("form.fieldTitlePlaceholder")}
              {...statusOf(faults.title, t("form.fieldRequired"))}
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
                layout="fill"
                onChange={(value) => {
                  change({ knowsDate: value === "known" });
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
                  {...statusOf(
                    faults.photographerEmail,
                    t("form.emailInvalid"),
                  )}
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
    </>
  );
}
