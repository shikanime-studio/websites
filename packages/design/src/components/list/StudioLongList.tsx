import type { AriaAttributes, CSSProperties, ReactNode } from "react";
import type { ListMark } from "../../list/sought";
import type { LongRows } from "../../list/useLongRows";
import type { LongLists } from "../../usual";
import { Fragment } from "react";
import { useSoughtPlace } from "../../list/sought";
import { useFocusedPlace } from "../../list/useFocusedPlace";
import { useLongRows } from "../../list/useLongRows";
import { usualLongLists } from "../../usual";

/** Says which one it is of how many, in a list that isn't drawn whole. */
export interface StudioListPlace extends Pick<
  AriaAttributes,
  "aria-posinset" | "aria-setsize"
> {
  /** From 0 on. */
  "data-place"?: number;
}

export interface StudioLongListProps<Item> {
  /** `ol` when the order says something, `div` when it is no list to hear. */
  as?: "div" | "ol" | "ul";
  items: readonly Item[];
  /** What tells one from the others. */
  keyOf: (item: Item, index: number) => string;
  /** Draws one as an `li`, or what `as` takes, which takes its place as attributes. */
  children: (item: Item, place: StudioListPlace, index: number) => ReactNode;
  /** When it is long, and how much is drawn around what is in sight. */
  drawing?: Partial<LongLists>;
  /** How each is marked, where the search of the app points at one. */
  mark?: ListMark<Item>;
  "aria-label"?: string | undefined;
  "aria-labelledby"?: string | undefined;
  className?: string;
  /** What `className` can't say. The room above and below is added to it. */
  style?: CSSProperties;
}

/** Lists of one page are told apart by what they are called. */
const listName = (called = "") =>
  typeof location === "undefined" ? called : `${location.pathname} ${called}`;

const roomOf = ({ spaces: { before, after } }: LongRows): CSSProperties => ({
  paddingBlock: `${before}px ${after}px`,
  // What is above is made up for here, which the browser must not do again.
  overflowAnchor: "none",
});

const Room = ({ as: Thing, height }: { as: "div" | "li"; height: number }) => (
  <Thing
    aria-hidden
    role="presentation"
    style={{ flexShrink: 0, gridColumn: "1 / -1", height }}
  />
);

/** The drawn rows, with room in place of what is missing between them. */
const drawRows = (
  { rows, spaces, columns }: LongRows,
  draw: (from: number, to: number) => ReactNode[],
  as: "div" | "li",
) =>
  rows.flatMap(({ index }) => {
    const space = spaces.between.get(index);
    const things = draw(index * columns, (index + 1) * columns);
    return space === undefined
      ? things
      : [...things, <Room as={as} height={space} key={`after ${index}`} />];
  });

/**
 * A list that may grow without an end. A short one is drawn whole. Of a long
 * one only what is in sight is there, with as much above and below. It scrolls
 * with the page or the panel that it is in, and its `className` sets it out as
 * a column or as a grid.
 */
export function StudioLongList<Item>({
  as = "ul",
  items,
  keyOf,
  children,
  drawing,
  mark,
  style,
  ...named
}: StudioLongListProps<Item>) {
  const lists = { ...usualLongLists, ...drawing };
  const count = items.length;
  const isLong = count > lists.whole;
  const { focused, ...onFocus } = useFocusedPlace();
  const sought = useSoughtPlace(items, mark);
  const long = useLongRows({
    ...{ ...lists, count },
    name: listName(named["aria-label"] ?? named["aria-labelledby"]),
    staying: [focused, sought].filter((at) => at !== null),
  });

  const draw = (from: number, to: number) =>
    items.slice(from, to).map((item, at) => {
      const index = from + at;
      const place = {
        "data-place": index,
        ...(as !== "div" && {
          "aria-posinset": index + 1,
          "aria-setsize": count,
        }),
      };
      return (
        <Fragment key={keyOf(item, index)}>
          {children(item, isLong ? place : {}, index)}
        </Fragment>
      );
    });
  const shown = {
    ...named,
    ...(isLong && onFocus),
    style: isLong ? { ...style, ...roomOf(long) } : style,
    ref: long.ref,
    children: isLong
      ? drawRows(long, draw, as === "div" ? "div" : "li")
      : draw(0, count),
  };
  if (as === "div") return <div {...shown} />;
  return as === "ol" ? <ol {...shown} /> : <ul {...shown} />;
}
