import { ReactNode } from "react";
import { Cake } from "lucide-react";
import { PatternPanel } from "./PatternPanel";
import { useSession } from "../hooks/useSession";
import { greetingForDate, isBirthdayToday, zonedParts } from "../lib/greeting";

export function WelcomeBanner({
  name,
  summary,
  primary,
  secondary,
  heading,
}: {
  name: string;
  summary: string;
  primary?: ReactNode;
  secondary?: ReactNode;
  heading?: string;
}) {
  const session = useSession();
  const now = new Date();
  const parts = zonedParts(now);
  const date = new Date(Date.UTC(parts.year, parts.month - 1, parts.day)).toLocaleDateString("en-IN", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
  const rawName = session.data?.firstName || name.split(" ")[0] || name;
  const displayName = rawName ? rawName.charAt(0).toUpperCase() + rawName.slice(1) : rawName;
  const birthday = isBirthdayToday(session.data?.dateOfBirth, now);
  return (
    <PatternPanel tone="navy" className={`mb-5 ${birthday ? "birthday-banner" : ""}`}>
      {birthday ? (
        <div className="birthday-confetti" aria-hidden="true">
          {Array.from({ length: 12 }).map((_, index) => <span key={index} style={{ left: `${8 + index * 7.5}%`, animationDelay: `${index * 80}ms` }} />)}
        </div>
      ) : null}
      <div className="relative z-10 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="text-xs font-medium uppercase tracking-[0.16em] text-[#D6E4F7]">{date}</p>
          {heading ? <h1 className="mt-2 text-[28px] font-semibold tracking-tight text-white">{heading}</h1> : null}
          <p className={`${heading ? "mt-1" : "mt-2"} text-lg font-medium text-white`}>{greetingForDate(now)}, {displayName}!</p>
          {birthday ? (
            <div className="birthday-copy mt-3 max-w-2xl">
              <p className="flex items-center gap-2 text-base font-semibold text-white"><Cake size={16} /> Happy Birthday, {displayName}! 🎉</p>
              <p className="mt-1 text-sm text-[#E8EEF7]">Wishing you a wonderful birthday filled with happiness, success and new opportunities.</p>
              <p className="mt-1 text-sm text-[#D6E4F7]">With warm wishes from the Content Club by Urban Nexus team.</p>
            </div>
          ) : (
            <p className="mt-1 max-w-2xl text-sm text-[#E8EEF7]">{summary}</p>
          )}
          {birthday ? <p className="mt-2 max-w-2xl text-sm text-[#E8EEF7]">{summary}</p> : null}
        </div>
        <div className="flex flex-wrap gap-2">
          {primary}
          {secondary}
        </div>
      </div>
    </PatternPanel>
  );
}
