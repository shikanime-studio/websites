/** A slider of an effect. */
export interface Slider {
  readonly label: string;
  /** Where the effect leaves the photo as it is. */
  readonly default: number;
  readonly min: number;
  readonly max: number;
  readonly step: number;
  /** Sliders of one group are shown together, one group at a time. */
  readonly group?: string;
}

export const make = (slider: Slider): Slider => slider;
