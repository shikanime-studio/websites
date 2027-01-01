import type { SharedContent } from "@shikanime-studio/fade-sdk/shared-module";
import type { OwnEffect } from "../effects/own-effects";
import type { Preset } from "../presets/presets";
import { isSharedModule } from "@shikanime-studio/fade-sdk/shared-module";
import { nameOf } from "../effects/own-effects";

/** What someone made on this device, and can share. */

export interface Sendable {
  /** The marketplace knows it by the id that it has here, in every version. */
  readonly id: string;
  /** Nothing for an effect that never was one. */
  readonly name: string | undefined;
  readonly content: SharedContent;
}

/** Without what came from the marketplace, which is somebody else's. */
export function sendableOf(
  effects: readonly OwnEffect[],
  presets: readonly Preset[],
): readonly Sendable[] {
  return [
    ...presets
      // The marketplace has no place for what a preset does to people yet.
      .filter(({ origin, people }) => origin === undefined && !people)
      .map(({ id, name, modules }): Sendable => ({
        ...{ id, name },
        content: { _tag: "preset", modules },
      })),
    ...effects
      .filter(({ origin }) => origin === undefined)
      .map((effect): Sendable => ({
        ...{ id: effect.key, name: nameOf(effect) },
        content: { _tag: "effect", source: effect.source },
      })),
  ].filter(({ id }) => isSharedModule(id));
}
