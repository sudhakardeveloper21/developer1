"use client";

import { Input } from "@/components/ui/input";

export function TaskFilters({
  search,
  onSearchChange,
  service,
  onServiceChange,
  status,
  onStatusChange,
  sort,
  onSortChange,
  services,
  statuses,
}: {
  search: string;
  onSearchChange: (v: string) => void;
  service: string;
  onServiceChange: (v: string) => void;
  status: string;
  onStatusChange: (v: string) => void;
  sort: string;
  onSortChange: (v: string) => void;
  services: string[];
  statuses: string[];
}) {
  return (
    <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
      <Input
        placeholder="Search task ID or title"
        value={search}
        onChange={(e) => onSearchChange(e.target.value)}
        className="h-10 bg-white"
      />
      <select
        className="h-10 rounded-md border border-brand-border bg-white px-3 text-sm"
        value={service}
        onChange={(e) => onServiceChange(e.target.value)}
      >
        <option value="">All services</option>
        {services.map((s) => (
          <option key={s} value={s}>
            {s}
          </option>
        ))}
      </select>
      <select
        className="h-10 rounded-md border border-brand-border bg-white px-3 text-sm"
        value={status}
        onChange={(e) => onStatusChange(e.target.value)}
      >
        <option value="">All statuses</option>
        {statuses.map((s) => (
          <option key={s} value={s}>
            {s}
          </option>
        ))}
      </select>
      <select
        className="h-10 rounded-md border border-brand-border bg-white px-3 text-sm"
        value={sort}
        onChange={(e) => onSortChange(e.target.value)}
      >
        <option value="latest">Latest first</option>
        <option value="oldest">Oldest first</option>
      </select>
    </div>
  );
}