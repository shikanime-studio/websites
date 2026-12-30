const gaps = /[\p{Cc}\s]+/gu;

/** Text for a header, which ends at the end of its line. */
export const oneLine = (text: string): string =>
  text.replaceAll(gaps, " ").trim();
