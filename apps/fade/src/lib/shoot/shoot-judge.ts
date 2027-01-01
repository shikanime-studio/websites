import type { Outline } from "@shikanime-studio/images/people";
import type { Blemish } from "@shikanime-studio/people";
import type { ServiceLost } from "@shikanime-studio/std/worker-service";
import type { TiltLimits } from "../crop/tilt";
import type { WallLimits, Walls } from "../crop/walls";
import type { Findings, Sorted } from "./shoot";
import type { LookFailed } from "./shoot-judge-rpcs";
import * as WorkerService from "@shikanime-studio/std/worker-service";
import { Context, Effect, Layer } from "effect";
import { ShootJudgeRpcs } from "./shoot-judge-rpcs";

/** A photo to look at. */
export interface Looked {
  readonly picture: Blob;
  readonly file: Blob;
  readonly outlines: readonly Outline[] | null;
}

/** Judges the photos of a shoot, in a worker that is there when it is needed. */
export class ShootJudge extends Context.Service<
  ShootJudge,
  {
    readonly look: (
      photo: Looked,
    ) => Effect.Effect<Findings, LookFailed | ServiceLost>;
    readonly tilt: (
      picture: Blemish.Picture,
      limits: TiltLimits,
    ) => Effect.Effect<number | null, ServiceLost>;
    readonly walls: (
      picture: Blemish.Picture,
      limits: WallLimits,
    ) => Effect.Effect<Walls | null, ServiceLost>;
    readonly sort: (
      shoot: ReadonlyArray<Findings | undefined>,
    ) => Effect.Effect<Sorted, ServiceLost>;
  }
>()("fade/ShootJudge") {}

const make = (spawn: WorkerService.Options["spawn"]) =>
  Effect.map(WorkerService.connect(ShootJudgeRpcs, { spawn }), (ask) =>
    ShootJudge.of({
      look: (photo) => ask((judge) => judge.look(photo)),
      tilt: (picture, limits) =>
        ask((judge) => judge.tilt({ picture, limits })),
      walls: (picture, limits) =>
        ask((judge) => judge.walls({ picture, limits })),
      sort: (shoot) => ask((judge) => judge.sort({ shoot })),
    }),
  );

export const layer = (spawn: WorkerService.Options["spawn"]) =>
  Layer.effect(ShootJudge, make(spawn));
