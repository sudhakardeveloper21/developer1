import { Link } from "react-router-dom";
import { EmptyState } from "./ui";

export type TimelineEvent = {
  id: string;
  event: string;
  message?: string;
  actor?: string;
  createdAt?: string;
  href?: string;
};

export function ActivityTimeline({ events, empty = "Activity will appear here as work moves forward." }: { events: TimelineEvent[]; empty?: string }) {
  if (!events.length) return <EmptyState title="No activity yet" message={empty} />;
  return (
    <ol className="space-y-4">
      {events.map((item) => (
        <li key={item.id} className="flex gap-3">
          <span className="mt-1 h-2.5 w-2.5 shrink-0 rounded-full bg-[#163C6D]" />
          <div>
            <p className="text-sm font-medium text-[#0F172A]">{item.event.replace(/_/g, " ")}</p>
            {item.message ? <p className="text-sm text-[#64748B]">{item.message}</p> : null}
            <p className="mt-1 text-xs text-[#64748B]">
              {item.actor ? `${item.actor} · ` : ""}
              {item.createdAt ? new Date(item.createdAt).toLocaleString("en-IN") : ""}
              {item.href ? <> · <Link className="text-[#163C6D]" to={item.href}>Open</Link></> : null}
            </p>
          </div>
        </li>
      ))}
    </ol>
  );
}
