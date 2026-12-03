import type {PlaceValue} from "../components/PlaceField";
import { Button } from "@astryxdesign/core/Button";
import { TextInput } from "@astryxdesign/core/TextInput";
import { useToast } from "@astryxdesign/core/Toast";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Effect } from "effect";
import { useState } from "react";
import { PlaceField  } from "../components/PlaceField";
import { MESSAGES } from "../i18n";
import { createSortie } from "../lib/atoms";
import { DEFAULTS } from "../lib/config";
import { dateRange } from "../lib/sortie";

export const Route = createFileRoute("/new")({
  component: NewSortie,
});

function NewSortie() {
  const navigate = useNavigate();
  const toast = useToast();
  const horizon = { start: new Date().toISOString().slice(0, 10), days: DEFAULTS.horizonDays };
  const [title, setTitle] = useState("");
  const [place, setPlace] = useState<PlaceValue>({
    name: "",
    query: "",
    lat: null,
    lng: null,
  });
  const [horizonStart, setHorizonStart] = useState(horizon.start);
  const [horizonDays, setHorizonDays] = useState<number>(horizon.days);
  const [durationMinutes, setDurationMinutes] = useState<number>(
    DEFAULTS.durationMinutes,
  );
  const [note, setNote] = useState("");
  const [people, setPeople] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  const days = dateRange(horizonStart, Math.max(1, horizonDays));

  function submit(): void {
    if (!title.trim()) {
      toast({ body: "Give the sortie a name first.", type: "error" });
      return;
    }
    setIsSaving(true);
    void Effect.runPromise(
      createSortie({
        title: title.trim(),
        note: note.trim(),
        placeName: place.name.trim(),
        placeQuery: place.query.trim() || place.name.trim(),
        placeLat: place.lat,
        placeLng: place.lng,
        timezone: DEFAULTS.timezone,
        horizonStart,
        horizonDays,
        durationMinutes,
        people,
      }),
    )
      .then((created) => {
        return navigate({
          to: "/s/$token",
          params: { token: created.shareToken },
        });
      })
      .catch((cause: unknown) => {
        setIsSaving(false);
        toast({
          body:
            cause instanceof Error ? cause.message : "The sortie was not saved.",
          type: "error",
        });
      });
  }

  return (
    <div className="studio-shell so-band">
      <p className="so-eyebrow">{MESSAGES.new.title}</p>
      <h1 className="so-display mt-4 text-[clamp(2rem,4.5vw,3.1rem)]">
        {MESSAGES.new.subtitle}
      </h1>

      <div className="mt-14 grid grid-cols-1 gap-x-16 gap-y-10 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="flex flex-col gap-8">
          <TextInput
            label={MESSAGES.new.nameLabel}
            placeholder={MESSAGES.new.namePlaceholder}
            value={title}
            onChange={setTitle}
            hasAutoFocus
          />

          <PlaceField value={place} onChange={setPlace} />

          <div>
            <p className="m-0 text-[13px] font-medium text-[var(--so-ink)]">
              {MESSAGES.new.dateLabel}
            </p>
            <p className="m-0 mt-1 text-[12px] text-[var(--so-ink-soft)]">
              {MESSAGES.new.dateHint}
            </p>
            <div className="mt-3 flex flex-wrap items-end gap-4">
              <label className="flex flex-col gap-1 text-[11px] tracking-[0.08em] text-[var(--so-ink-faint)] uppercase">
                From
                <input
                  type="date"
                  value={horizonStart}
                  onChange={(event) => {
                    setHorizonStart(event.target.value);
                  }}
                  className="border border-[var(--so-line-strong)] bg-transparent px-2.5 py-1.5 text-[13px] text-[var(--so-ink)]"
                />
              </label>
              <label className="flex flex-col gap-1 text-[11px] tracking-[0.08em] text-[var(--so-ink-faint)] uppercase">
                Days
                <input
                  type="number"
                  min={1}
                  max={60}
                  value={horizonDays}
                  onChange={(event) => {
                    setHorizonDays(Number(event.target.value) || 1);
                  }}
                  className="w-24 border border-[var(--so-line-strong)] bg-transparent px-2.5 py-1.5 text-[13px] text-[var(--so-ink)]"
                />
              </label>
              <p className="m-0 pb-2 text-[12px] text-[var(--so-ink-faint)]">
                {days[0]}
                {" → "}
                {days.at(-1)}
              </p>
            </div>
          </div>

          <div>
            <p className="m-0 text-[13px] font-medium text-[var(--so-ink)]">
              {MESSAGES.new.durationLabel}
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              {[60, 90, 120, 180, 240].map((minutes) => (
                <button
                  key={minutes}
                  type="button"
                  onClick={() => {
                    setDurationMinutes(minutes);
                  }}
                  className={[
                    "border px-3.5 py-1.5 text-[12.5px] transition-colors",
                    durationMinutes === minutes
                      ? "border-[var(--so-accent)] bg-[var(--so-accent)] text-[var(--so-ink-on-accent)]"
                      : "border-[var(--so-line-strong)] text-[var(--so-ink-soft)] hover:border-[var(--so-ink-soft)]",
                  ].join(" ")}
                >
                  {minutes < 60 ? `${String(minutes)}m` : `${String(minutes / 60)}h${minutes % 60 ? String(minutes % 60) : ""}`}
                </button>
              ))}
            </div>
          </div>

          <TextInput
            label={MESSAGES.new.noteLabel}
            placeholder={MESSAGES.new.notePlaceholder}
            value={note}
            onChange={setNote}
            isOptional
          />
        </div>

        <aside className="flex flex-col gap-8">
          <div>
            <label
              className="m-0 block text-[13px] font-medium text-[var(--so-ink)]"
              htmlFor="people"
            >
              {MESSAGES.new.peopleLabel}
            </label>
            <p className="m-0 mt-1 text-[12px] text-[var(--so-ink-soft)]">
              {MESSAGES.new.peopleHint}
            </p>
            <textarea
              id="people"
              value={people}
              onChange={(event) => {
                setPeople(event.target.value);
              }}
              rows={4}
              placeholder={MESSAGES.new.peoplePlaceholder}
              className="mt-3 w-full resize-y border border-[var(--so-line-strong)] bg-transparent px-3 py-2 text-[13px] leading-relaxed text-[var(--so-ink)] outline-none focus:border-[var(--so-accent)]"
            />
          </div>

          <div className="border-t border-[var(--so-line)] pt-6">
            <Button
              label={isSaving ? MESSAGES.new.submitting : MESSAGES.new.submit}
              variant="primary"
              size="lg"
              width="100%"
              isLoading={isSaving}
              onClick={submit}
            />
            <p className="m-0 mt-4 text-[12px] leading-relaxed text-[var(--so-ink-faint)]">
              You get one link. Send it to anyone; they add their calendar and
              the grid fills in.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
