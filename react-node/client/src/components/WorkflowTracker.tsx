const STAGES = [
  "requested",
  "approved_for_work",
  "paid",
  "brief_complete",
  "brief_checked",
  "queued",
  "in_production",
  "qa",
  "delivered",
  "approved",
];

export function WorkflowTracker({ current }: { current?: string }) {
  const index = Math.max(STAGES.indexOf(current || ""), 0);
  return (
    <ol className="flex gap-2 overflow-x-auto pb-2">
      {STAGES.map((stage, stageIndex) => (
        <li key={stage} className={`min-w-[110px] rounded-2xl px-3 py-2 text-xs font-semibold ${stageIndex <= index ? "bg-[#163C6D] text-white" : "bg-white text-[#475569]"}`}>
          {stage.replace(/_/g, " ")}
        </li>
      ))}
    </ol>
  );
}
