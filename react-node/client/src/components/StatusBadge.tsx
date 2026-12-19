export function StatusBadge({ value }: { value?: string }) {
  const label = (value || "unknown").replace(/_/g, " ");
  return <span className="rounded-full bg-[#DCE5F5] px-2.5 py-1 text-xs font-semibold capitalize text-[#163C6D]">{label}</span>;
}
