import type { OwnEffect } from "../../lib/effects/own-effects";
import type { Blend } from "../../lib/effects/picture-source";
import { Button } from "@astryxdesign/core/Button";
import {
  SegmentedControl,
  SegmentedControlItem,
} from "@astryxdesign/core/SegmentedControl";
import { useAtom, useAtomMount, useAtomSet } from "@effect/atom-react";
import { Effect } from "effect";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { ImagePlus } from "lucide-react";
import { useWords } from "../../i18n/messages";
import { otherPictureAtom } from "../../lib/effects/picture-effects";
import {
  blendIn,
  Blends,
  pictureIn,
  withBlend,
} from "../../lib/effects/picture-source";
import {
  effectActionAtom,
  makeEffectAtom,
} from "../../lib/effects/write-effects";
import { pickPicture } from "../../lib/photos/fs";
import { PictureThumb } from "../backdrops/PictureThumb";
import { PictureFailed } from "./PictureFailed";

/** The picture that an effect puts over a photo, and how. */
export function EffectPicture({ effect }: { effect: OwnEffect }) {
  const { key, source } = effect;
  // It is made again after a change, for as long as something waits for it.
  useAtomMount(makeEffectAtom(key));
  const picture = pictureIn(source);
  const blend = blendIn(source);
  if (picture === undefined) return null;
  return (
    <div className="flex flex-col gap-2">
      <ChosenPicture effect={key} picture={picture} />
      {blend && <BlendChoice blend={blend} effect={key} />}
    </div>
  );
}

function ChosenPicture({
  effect,
  picture,
}: {
  /** Its key. */
  effect: string;
  picture: string;
}) {
  const t = useWords();
  const [chosen, choose] = useAtom(otherPictureAtom(effect));
  const pick = () =>
    void Effect.runPromise(pickPicture).then((file) => {
      if (file) choose(file);
    });
  return (
    <>
      <div className="flex items-center gap-2">
        <PictureThumb
          key={picture}
          id={picture}
          name={t("pictureEffect.chosen")}
        />
        <Button
          icon={<ImagePlus className="h-4 w-4" />}
          isLoading={chosen.waiting}
          label={t("pictureEffect.choose")}
          onClick={pick}
          size="sm"
          variant="secondary"
        />
      </div>
      {AsyncResult.isFailure(chosen) && !chosen.waiting && <PictureFailed />}
    </>
  );
}

function BlendChoice({
  effect: key,
  blend,
}: {
  /** Its key. */
  effect: string;
  blend: Blend;
}) {
  const t = useWords();
  const dispatch = useAtomSet(effectActionAtom);
  const choose = (name: string) => {
    const next = Blends.find((one) => one === name);
    if (!next) return;
    dispatch({
      ...{ _tag: "rewrite", key },
      change: (source) => withBlend(source, next),
    });
  };
  return (
    <SegmentedControl
      label={t("pictureEffect.blend")}
      size="sm"
      value={blend}
      onChange={choose}
      className="h-auto! flex-wrap pointer-coarse:[&>button]:min-h-10"
    >
      {Blends.map((name) => (
        <SegmentedControlItem
          key={name}
          value={name}
          label={t(`pictureEffect.blend.${name}`)}
        />
      ))}
    </SegmentedControl>
  );
}
