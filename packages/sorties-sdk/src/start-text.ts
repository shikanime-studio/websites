/**
 * When a sortie starts, on the clocks of its place: "8 Jul 2027, 10:30". Takes
 * the `startsLocal` of any call.
 */
export function startText(startsLocal: string, language: string): string {
  const hasTime = startsLocal.includes("T");
  const date = new Date(hasTime ? `${startsLocal}Z` : startsLocal);
  // It came from another app, and a day can be written that is in no month.
  if (Number.isNaN(date.getTime())) return startsLocal;
  return new Intl.DateTimeFormat(language, {
    dateStyle: "medium",
    ...(hasTime && { timeStyle: "short" }),
    timeZone: "UTC",
  }).format(date);
}
