import { Schema } from "effect";
import { Name, Words } from "./internal/words";

/**
 * What a module shows. It says what is there, and the app draws it with its own
 * parts. So no module can draw over the app, or look like a question of it.
 */

const MostBlocks = 60;

const control = { id: Name, label: Words(60) };

/** One thing in a panel, from top to bottom. */
export const Block = Schema.Union([
  Schema.TaggedStruct("text", { words: Words(1000) }),
  Schema.TaggedStruct("button", {
    ...control,
    /** The key of a capability that it is of no use without. */
    needs: Schema.optionalKey(Schema.String),
  }),
  Schema.TaggedStruct("slider", {
    ...control,
    min: Schema.Finite,
    max: Schema.Finite,
    value: Schema.Finite,
  }).check(
    Schema.makeFilter(
      ({ min, max, value }) =>
        (min < max && value >= min && value <= max) ||
        "the value must be from min to max, and min below max",
    ),
  ),
]);
export type Block = typeof Block.Type;

const idsOf = (blocks: ReadonlyArray<Block>) =>
  blocks.flatMap((block) => ("id" in block ? [block.id] : []));

/** All that a module shows at once. */
export const Panel = Schema.Array(Block).check(
  Schema.isMaxLength(MostBlocks),
  Schema.makeFilter((blocks) => {
    const ids = idsOf(blocks);
    return new Set(ids).size === ids.length || "two controls share an id";
  }),
);
export type Panel = typeof Panel.Type;

/** What a person did in the panel. */
export const Used = Schema.Union([
  Schema.TaggedStruct("pressed", { id: Name }),
  Schema.TaggedStruct("moved", { id: Name, value: Schema.Finite }),
]);
export type Used = typeof Used.Type;
