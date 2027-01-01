/** A picture that an effect draws with. Fade keeps it, and the effect names it. */
export interface Picture {
  /** What Fade knows it by, which comes from what is in it. */
  readonly id: string;
}

export const make = (picture: Picture): Picture => picture;
