export const DEFAULT_TIMEZONE = "Asia/Kolkata";

export function zonedParts(date: Date, timeZone = DEFAULT_TIMEZONE) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  const read = (type: string) => Number(parts.find((part) => part.type === type)?.value || 0);
  return { year: read("year"), month: read("month"), day: read("day"), hour: read("hour") };
}

export function greetingForHour(hour: number) {
  if (hour >= 5 && hour < 12) return "Good morning";
  if (hour >= 12 && hour < 17) return "Good afternoon";
  if (hour >= 17 && hour < 21) return "Good evening";
  return "Good night";
}

export function greetingForDate(date: Date, timeZone = DEFAULT_TIMEZONE) {
  return greetingForHour(zonedParts(date, timeZone).hour);
}

export function isLeapYear(year: number) {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

export function parseDateOnly(value: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const utc = new Date(Date.UTC(year, month - 1, day));
  if (utc.getUTCFullYear() !== year || utc.getUTCMonth() !== month - 1 || utc.getUTCDate() !== day) return null;
  return { year, month, day };
}

export function formatDateOnly(value: Date | null | undefined) {
  if (!value) return "";
  const year = value.getUTCFullYear();
  const month = String(value.getUTCMonth() + 1).padStart(2, "0");
  const day = String(value.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function formatDisplayDate(value: string) {
  const parsed = parseDateOnly(value);
  if (!parsed) return "";
  return `${String(parsed.day).padStart(2, "0")}/${String(parsed.month).padStart(2, "0")}/${parsed.year}`;
}

export function validateDateOfBirth(value: string | null | undefined, now = new Date(), timeZone = DEFAULT_TIMEZONE) {
  if (value == null || value === "") return null;
  const parsed = parseDateOnly(value);
  if (!parsed) throw new Error("Enter a valid date of birth.");
  const today = zonedParts(now, timeZone);
  const stamp = parsed.year * 10000 + parsed.month * 100 + parsed.day;
  const todayStamp = today.year * 10000 + today.month * 100 + today.day;
  if (stamp > todayStamp) throw new Error("Date of birth cannot be in the future.");
  return `${String(parsed.year).padStart(4, "0")}-${String(parsed.month).padStart(2, "0")}-${String(parsed.day).padStart(2, "0")}`;
}

export function isBirthdayToday(dateOfBirth: string | null | undefined, now = new Date(), timeZone = DEFAULT_TIMEZONE) {
  if (!dateOfBirth) return false;
  const parsed = parseDateOnly(dateOfBirth);
  if (!parsed) return false;
  const today = zonedParts(now, timeZone);
  if (parsed.month === 2 && parsed.day === 29 && !isLeapYear(today.year)) {
    return today.month === 2 && today.day === 28;
  }
  return parsed.month === today.month && parsed.day === today.day;
}

export function dateOnlyToUtc(value: string) {
  const parsed = parseDateOnly(value);
  if (!parsed) return null;
  return new Date(Date.UTC(parsed.year, parsed.month - 1, parsed.day));
}
