/** How long the shutter was open: as a part of a second when it was shorter. */
export const shutterOf = (seconds: number, numbers: Intl.NumberFormat) =>
  seconds >= 1
    ? `${numbers.format(seconds)}s`
    : `1/${Math.round(1 / seconds).toString()}s`;
