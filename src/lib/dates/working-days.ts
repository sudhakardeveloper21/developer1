import { addDays, format, isWeekend, parseISO } from "date-fns";
import { formatInTimeZone } from "date-fns-tz";

export type WorkingCalendar = {
  workingWeekdays: number[]; // 1=Mon .. 7=Sun (date-fns: 0=Sun)
  holidays: string[]; // YYYY-MM-DD
};

const DEFAULT_CALENDAR: WorkingCalendar = {
  workingWeekdays: [1, 2, 3, 4, 5],
  holidays: [],
};

function isWorkingDay(date: Date, calendar: WorkingCalendar): boolean {
  const iso = format(date, "yyyy-MM-dd");
  if (calendar.holidays.includes(iso)) return false;
  const dow = date.getDay();
  const mapped = dow === 0 ? 7 : dow;
  return calendar.workingWeekdays.includes(mapped);
}

export function addWorkingDays(
  start: Date,
  days: number,
  calendar: WorkingCalendar = DEFAULT_CALENDAR,
): Date {
  let remaining = days;
  let current = new Date(start);
  while (remaining > 0) {
    current = addDays(current, 1);
    if (isWorkingDay(current, calendar)) remaining -= 1;
  }
  return current;
}

export function addWorkingDaysFromIso(
  startIso: string,
  days: number,
  calendar?: WorkingCalendar,
): string {
  return format(addWorkingDays(parseISO(startIso), days, calendar), "yyyy-MM-dd");
}

export function workingDaysBetween(start: Date, end: Date, calendar: WorkingCalendar): number {
  let count = 0;
  let current = new Date(start);
  while (current < end) {
    current = addDays(current, 1);
    if (isWorkingDay(current, calendar)) count += 1;
  }
  return count;
}

export function formatDisplayDate(iso: string, tz = "Asia/Kolkata"): string {
  return formatInTimeZone(parseISO(iso), tz, "dd MMM yyyy");
}