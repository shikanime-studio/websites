import type { GridDay, PersonBusy } from "../lib/sortie";
import { MESSAGES } from "../i18n";
import { formatTime, initialsOf } from "../lib/sortie";

/**
 * The availability heat map.
 *
 * Earlier drafts drew one row of half-hour ticks per person, which is honest
 * data and useless design: at fourteen days every tick is a 3px hairline and
 * the whole thing reads as a barcode. Nobody can find "when" in a barcode.
 *
 * So the grid is transposed. Days run across, the time of day runs down, and
 * each cell is tinted by how many people are free in it. The answer — the
 * evening everyone shares — is the darkest block on the page, found before
 * any reading happens. Who is free stays one tap away, in the roster.
 *
 * A cell is read-only. The clickable thing is a window card below, because a
 * 12px target is a lie about fingers.
 */

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const WEEK_SIZE = 7;

function chunk<T>(items: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let index = 0; index < items.length; index += size) {
    out.push(items.slice(index, index + size));
  }
  return out;
}

/**
 * One row per hour: the grid's own resolution is 30 minutes, so two adjacent
 * slots collapse into a row whose tint is their average. Averaging is honest
 * here — a row that is half free is drawn half-strength.
 */
function hourRows(day: GridDay): Array<{
  hourStart: number;
  free: number;
  total: number;
  freeIds: number[];
}> {
  const rows: Array<{
    hourStart: number;
    free: number;
    total: number;
    freeIds: number[];
  }> = [];
  for (let index = 0; index < day.slots.length; index += 2) {
    const first = day.slots[index];
    const second = day.slots[index + 1];
    if (!first) {
      continue;
    }
    const total = day.slots.length * 0 + (first.freeIds.length + first.busyIds.length);
    if (!second) {
      rows.push({
        hourStart: first.start,
        free: first.free,
        total,
        freeIds: first.freeIds,
      });
      continue;
    }
    const shared = first.freeIds.filter((id) => second.freeIds.includes(id));
    rows.push({
      hourStart: first.start,
      free: shared.length,
      total,
      freeIds: shared,
    });
  }
  return rows;
}

/**
 * The hour axis is a list of hour-of-day offsets, not absolute instants: each
 * column is placed by `trimmedHours + index`, so a day whose morning is
 * already spent still lines up with the rest.
 */
function axisHours(days: GridDay[], timezone: string): Array<{
  offset: number;
  label: string;
}> {
  const fullest = days.reduce<GridDay | null>(
    (best, day) => (day.slots.length > (best?.slots.length ?? 0) ? day : best),
    null,
  );
  const firstSlot = fullest?.slots[0];
  if (!fullest || !firstSlot) {
    return [];
  }
  return hourRows(fullest).map((_row, index) => ({
    offset: fullest.trimmedHours + index,
    label: formatTime(firstSlot.start + index * 60 * 60 * 1000, timezone),
  }));
}

export function AvailabilityGrid({
  grid,
  people,
  timezone,
  pickedStart,
  pickedSlots,
  roster,
}: {
  grid: GridDay[];
  /** Only people whose busy data is real or intentionally sampled. */
  people: PersonBusy[];
  timezone: string;
  pickedStart: number | null;
  pickedSlots: number;
  /** Everyone on the sortie, including those with no calendar to read. */
  roster: Array<{ id: number; name: string; availability: "google" | "sample" | "unknown" }>;
}) {
  // Nobody has a readable calendar yet. The roster still has to appear — it is
  // how a person sees that they are on the list and that the blank is a
  // missing grant, not a missing invite.
  if (people.length === 0) {
    return (
      <div className="so-heat">
        <Roster roster={roster} />
        <p className="so-empty">{MESSAGES.share.emptyGrid}</p>
      </div>
    );
  }
  if (grid.length === 0) {
    return null;
  }
  const weeks = chunk(grid, WEEK_SIZE);
  const total = people.length;
  const axis = axisHours(grid, timezone);

  return (
    <div className="so-heat">
      <Roster roster={roster} />

      {weeks.map((week, weekIndex) => (
        <div
          key={week[0]?.date ?? String(weekIndex)}
          className={weekIndex === 0 ? "mt-7" : "mt-9"}
        >
          <div
            className="so-heat__head"
            style={{ ["--so-days" as string]: String(week.length) }}
          >
            <span />
            {week.map((day) => (
              <div
                key={day.date}
                className={[
                  "so-day",
                  day.weekday === 0 || day.weekday === 6
                    ? "so-day--weekend"
                    : "",
                ]
                  .filter(Boolean)
                  .join(" ")}
              >
                <div className="so-day__name">{WEEKDAYS[day.weekday]}</div>
                <div className="so-day__num">{day.date.slice(8, 10)}</div>
              </div>
            ))}
          </div>

          <div
            className="so-heat__body"
            style={{ ["--so-days" as string]: String(week.length) }}
          >
            <div className="so-heat__hours">
              {axis.map((hour) => (
                <span key={hour.offset} className="so-heat__hour">
                  {hour.label}
                </span>
              ))}
            </div>
            {week.map((day) => (
              <DayColumn
                key={day.date}
                day={day}
                axis={axis}
                people={people}
                timezone={timezone}
                pickedStart={pickedStart}
                pickedSlots={pickedSlots}
              />
            ))}
          </div>
        </div>
      ))}

      <Legend total={total} timezone={timezone} grid={grid} />
    </div>
  );
}

function DayColumn({
  day,
  axis,
  people,
  timezone,
  pickedStart,
  pickedSlots,
}: {
  day: GridDay;
  axis: Array<{ offset: number; label: string }>;
  people: PersonBusy[];
  timezone: string;
  pickedStart: number | null;
  pickedSlots: number;
}) {
  const pickedFrom =
    pickedStart === null
      ? -1
      : day.slots.findIndex((slot) => slot.start === pickedStart);
  const pickedEnd = pickedFrom + pickedSlots;

  // One cell per axis hour, whether or not this day has it. A day whose
  // morning is already in the past renders those hours as "gone" rather than
  // shrinking its column and knocking every row out of alignment.
  return (
    <div className="so-heat__col">
      {axis.map(({ offset }) => {
        const slotIndex = (offset - day.trimmedHours) * 2;
        if (slotIndex < 0 || slotIndex >= day.slots.length) {
          return (
            <span
              key={offset}
              className="so-heat__cell so-heat__cell--gone"
              aria-hidden="true"
            />
          );
        }
        const first = day.slots[slotIndex];
        const hourStart = first?.start ?? 0;
        if (!first) {
          return (
            <span
              key={offset}
              className="so-heat__cell so-heat__cell--gone"
              aria-hidden="true"
            />
          );
        }
        const second = day.slots[slotIndex + 1];
        const shared = second
          ? first.freeIds.filter((id) => second.freeIds.includes(id))
          : first.freeIds;
        const cellTotal = first.freeIds.length + first.busyIds.length;
        const cellRatio = cellTotal === 0 ? 0 : shared.length / cellTotal;
        const level
          = cellRatio === 1
            ? 4
            : cellRatio >= 0.66
              ? 3
              : cellRatio >= 0.34
                ? 2
                : cellRatio > 0
                  ? 1
                  : 0;
        const isPicked
          = pickedFrom >= 0 && slotIndex >= pickedFrom && slotIndex < pickedEnd;
        const blocked = people.filter(
          (person) => !shared.includes(person.participantId),
        );
        const label
          = blocked.length === 0
            ? `Everyone free · ${formatTime(hourStart, timezone)}`
            : `${blocked.map((person) => person.name).join(", ")} busy · ${formatTime(hourStart, timezone)}`;
        return (
          <span
            key={offset}
            className={[
              "so-heat__cell",
              `so-heat__cell--l${String(level)}`,
              isPicked ? "so-heat__cell--picked" : "",
            ]
              .filter(Boolean)
              .join(" ")}
            title={label}
          >
            <span className="sr-only">{label}</span>
          </span>
        );
      })}
    </div>
  );
}

function Roster({
  roster,
}: {
  roster: Array<{ id: number; name: string; availability: "google" | "sample" | "unknown" }>;
}) {
  const readable = roster.filter(
    (person) => person.availability !== "unknown",
  ).length;
  return (
    <div className="so-roster">
      {roster.map((person) => (
        <span key={person.id} className="so-roster__person">
          <span
            className={
              person.availability === "unknown"
                ? "so-person__dot so-person__dot--unknown"
                : person.availability === "sample"
                  ? "so-person__dot"
                  : "so-person__dot so-person__dot--free"
            }
          >
            {initialsOf(person.name)}
          </span>
          <span className="so-roster__name">{person.name}</span>
          {person.availability === "unknown" ? (
            <span className="so-person__tag">no calendar</span>
          ) : null}
          {person.availability === "sample" ? (
            <span className="so-person__tag">invited</span>
          ) : null}
        </span>
      ))}
      <span className="so-roster__count">
        {readable}
        {" of "}
        {roster.length}
        {" calendars"}
      </span>
    </div>
  );
}

function Legend({
  total,
  timezone,
  grid,
}: {
  total: number;
  timezone: string;
  grid: GridDay[];
}) {
  const axis = axisHours(grid, timezone);
  const span
    = axis.length > 0
      ? `${axis[0]?.label ?? ""} – ${formatTime(
          (grid.find((day) => day.slots.length === axis.length * 2)?.slots[0]
            ?.start ?? 0)
            + axis.length * 60 * 60 * 1000,
          timezone,
        )}`
      : "";
  return (
    <div className="so-legend">
      <span className="so-legend__item">
        <span className="so-legend__swatch so-legend__swatch--l0" />
        nobody
      </span>
      <span className="so-legend__item">
        <span className="so-legend__swatch so-legend__swatch--l2" />
        some
      </span>
      <span className="so-legend__item">
        <span className="so-legend__swatch so-legend__swatch--l4" />
        all {total}
      </span>
      <span className="so-legend__item">
        <span className="so-legend__swatch so-legend__swatch--picked" />
        chosen
      </span>
      <span className="so-legend__note">{span}, one hour a row</span>
    </div>
  );
}
