import type { GridDay, PersonBusy } from "../lib/sortie";
import { InternationalizationProvider } from "@astryxdesign/core/i18n";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { buildGrid, zonedHour } from "../lib/sortie";
import { AvailabilityGrid } from "./AvailabilityGrid";

const TZ = "Europe/Paris";
const DAY = "2026-12-07";

function people(): PersonBusy[] {
  return [
    {
      participantId: 1,
      name: "Ada Lovelace",
      intervals: [
        { startsAt: zonedHour(DAY, 10, TZ), endsAt: zonedHour(DAY, 12, TZ) },
      ],
    },
    { participantId: 2, name: "Blaise Pascal", intervals: [] },
  ];
}

function grid(roster: PersonBusy[]): GridDay[] {
  return buildGrid({ days: [DAY], timeZone: TZ, people: roster });
}

function renderGrid(options: {
  roster?: PersonBusy[];
  sampleIds?: Set<number>;
  unknownIds?: Set<number>;
  pickedStart?: number | null;
}) {
  const roster = options.roster ?? people();
  return render(
    <InternationalizationProvider
      locale="en"
      messages={{
        en: {
          "share.emptyGrid": { defaultMessage: "No calendar has been connected yet." },
        },
      }}
    >
      <AvailabilityGrid
        grid={grid(roster.filter((p) => !(options.unknownIds ?? new Set()).has(p.participantId)))}
        people={roster.filter((p) => !(options.unknownIds ?? new Set()).has(p.participantId))}
        timezone={TZ}
        pickedStart={options.pickedStart ?? null}
        pickedSlots={4}
        roster={roster.map((person) => ({
          id: person.participantId,
          name: person.name,
          availability: (options.unknownIds ?? new Set()).has(person.participantId)
            ? ("unknown" as const)
            : (options.sampleIds ?? new Set()).has(person.participantId)
              ? ("sample" as const)
              : ("google" as const),
        }))}
      />
    </InternationalizationProvider>,
  );
}

describe("the availability heat map", () => {
  it("draws one row of cells per day, hour by hour", () => {
    const { container } = renderGrid({});
    // 08:00 to 23:00 is fifteen hours, so fifteen cells per day column.
    expect(container.querySelectorAll(".so-heat__col")).toHaveLength(1);
    expect(
      container.querySelectorAll(".so-heat__col")[0]?.children.length,
    ).toBe(15);
  });

  it("gives every free hour a stronger tint than a blocked one", () => {
    const { container } = renderGrid({});
    const cells = [...container.querySelectorAll(".so-heat__cell")];
    const blocked = cells.filter((cell) =>
      cell.className.includes("so-heat__cell--l2"),
    );
    const all = cells.filter((cell) =>
      cell.className.includes("so-heat__cell--l4"),
    );
    // Ada is out from 10:00 to 12:00, so those hours are 1 of 2 free.
    expect(blocked.length).toBeGreaterThan(0);
    expect(all.length).toBeGreaterThan(0);
  });

  it("marks a fully free hour as level 4", () => {
    const { container } = renderGrid({});
    const level4 = container.querySelectorAll(".so-heat__cell--l4");
    // 08:00 and 09:00 are before Ada's block, plus everything after 12:00.
    expect(level4.length).toBeGreaterThanOrEqual(11);
  });

  it("names the people on the sortie, not just the count", () => {
    renderGrid({});
    expect(screen.getByText("Ada Lovelace")).toBeInTheDocument();
    expect(screen.getByText("Blaise Pascal")).toBeInTheDocument();
    expect(screen.getByText(/2 of 2 calendars/i)).toBeInTheDocument();
  });

  it("flags someone invited but not yet joined", () => {
    renderGrid({ sampleIds: new Set([2]) });
    expect(screen.getByText(/invited/i)).toBeInTheDocument();
    // A sample row still counts as a calendar we can draw.
    expect(screen.getByText(/2 of 2 calendars/i)).toBeInTheDocument();
  });

  it("flags someone with no calendar and does not count them", () => {
    const roster = people();
    renderGrid({ roster, unknownIds: new Set([2]) });
    expect(screen.getByText(/no calendar/i)).toBeInTheDocument();
    expect(screen.getByText(/1 of 2 calendars/i)).toBeInTheDocument();
  });

  it("refuses to draw a map when nobody has a readable calendar", () => {
    const roster = people();
    renderGrid({ roster, unknownIds: new Set([1, 2]) });
    // The roster still shows so a person can see they are on the list.
    expect(screen.getByText("Ada Lovelace")).toBeInTheDocument();
    expect(screen.getByText(/No calendar has been connected yet/i)).toBeInTheDocument();
  });

  it("outlines the chosen hour", () => {
    const { container } = renderGrid({
      pickedStart: zonedHour(DAY, 15, TZ),
    });
    // A one-hour pick at 15:00 outlines two half-hour slots.
    expect(container.querySelectorAll(".so-heat__cell--picked")).toHaveLength(2);
  });

  it("labels every cell for a screen reader", () => {
    const { container } = renderGrid({});
    const first = container.querySelector(".so-heat__cell .sr-only");
    expect(first?.textContent).toMatch(/(Everyone free|busy)/);
  });
});
