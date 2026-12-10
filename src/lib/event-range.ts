import { isRealCalendarDate } from "./validation";

export const MAX_EVENT_DAYS = 366;

/** Inclusive calendar days, independent of daylight saving and the browser timezone. */
export function getEventDates(date: string, endDate?: string | null): Array<string> {
  const last = endDate || date;
  if (!isRealCalendarDate(date) || !isRealCalendarDate(last) || last < date) {
    return [];
  }
  const start = Date.parse(date + "T00:00:00Z");
  const count = (Date.parse(last + "T00:00:00Z") - start) / 86_400_000 + 1;
  if (count > MAX_EVENT_DAYS) {
    return [];
  }
  return Array.from({ length: count }, (_, index) =>
    new Date(start + index * 86_400_000).toISOString().slice(0, 10),
  );
}
