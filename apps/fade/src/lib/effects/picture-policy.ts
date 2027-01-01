import type { Blend } from "./picture-source";

/** How the pictures of effects are kept, and what they start with. */

/** How a picture is written. */
export interface Writing {
  /** Its longest side, in pixels. */
  readonly longEdge: number;
  /** From 0 to 1. */
  readonly quality: number;
}

export interface PicturePolicy {
  /** The first of these that is small enough to share is kept. */
  readonly sizes: readonly [Writing, ...Writing[]];
  /** Longest side of what is looked at to guess how it goes over a photo. */
  readonly glance: number;
  /** Below this brightness, from 0 to 1, a picture lightens. */
  readonly dark: number;
  /** Above this one it darkens. */
  readonly bright: number;
  /** Clear parts of a picture that make it a frame, as a share of it. */
  readonly clear: number;
  /** How strong it is at first. */
  readonly strength: Readonly<Record<Blend, number>>;
}

export const picturePolicy: PicturePolicy = {
  sizes: [
    { longEdge: 2048, quality: 0.8 },
    { longEdge: 2048, quality: 0.6 },
    { longEdge: 1536, quality: 0.6 },
    { longEdge: 1024, quality: 0.6 },
    { longEdge: 1024, quality: 0.3 },
  ],
  glance: 32,
  ...{ dark: 0.35, bright: 0.65, clear: 0.02 },
  strength: { texture: 0.6, lighten: 1, darken: 0.8, cover: 1 },
};
