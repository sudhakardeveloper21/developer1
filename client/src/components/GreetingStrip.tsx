import { Cake } from "lucide-react";
import { useSession } from "../hooks/useSession";
import { greetingForDate, isBirthdayToday } from "../lib/greeting";

export function GreetingStrip() {
  const session = useSession();
  const now = new Date();
  const rawName = session.data?.firstName || session.data?.name?.split(" ")[0] || "there";
  const displayName = rawName ? rawName.charAt(0).toUpperCase() + rawName.slice(1) : "there";
  const birthday = isBirthdayToday(session.data?.dateOfBirth, now);
  return (
    <div className={`mb-4 rounded-lg border px-4 py-2.5 ${birthday ? "border-[#6E95D1] bg-[#163C6D] text-white" : "border-[#E1DFE2] bg-white text-[#101D30]"}`}>
      <p className="text-sm font-medium">{greetingForDate(now)}, {displayName}</p>
      {birthday ? (
        <p className="mt-1 flex items-start gap-1.5 text-xs text-[#E8EEF7]">
          <Cake size={14} className="mt-0.5 shrink-0" />
          <span>Happy Birthday, {displayName}! Wishing you a wonderful birthday filled with happiness, success and new opportunities.</span>
        </p>
      ) : null}
    </div>
  );
}
