/** A short date in the given language; the year is added only when it is not the current one. */
export const shortDate = (locale: string) => (ms: number) => {
  const date = new Date(ms);
  const isThisYear = date.getFullYear() === new Date().getFullYear();
  return date.toLocaleDateString(locale, { day: "numeric", month: "short", ...(!isThisYear && { year: "numeric" }) });
};
