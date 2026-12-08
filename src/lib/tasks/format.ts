import { format, parseISO } from "date-fns";

export function formatTaskDates(submittedAt: string, dueDate: string | null): string {
  const sub = format(parseISO(submittedAt), "d MMM");
  if (!dueDate) return `Submitted ${sub}`;
  const due = format(parseISO(dueDate.length === 10 ? `${dueDate}T00:00:00` : dueDate), "d MMM");
  return `Submitted ${sub} · Due ${due}`;
}

export function formatScheduleDate(isoDate: string): string {
  return format(parseISO(isoDate.length === 10 ? `${isoDate}T00:00:00` : isoDate), "d MMM");
}