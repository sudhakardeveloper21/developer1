export function LoadingState({ label = "Loading..." }: { label?: string }) {
  return <p className="p-8 text-sm text-[#475569]">{label}</p>;
}
