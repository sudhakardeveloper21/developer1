export function Sparkline({ values }: { values: number[] }) {
  if (!values.length) return null;
  const max = Math.max(...values, 1);
  const points = values.map((value, index) => `${(index / Math.max(values.length - 1, 1)) * 100},${28 - (value / max) * 24}`).join(" ");
  return (
    <svg viewBox="0 0 100 28" className="mt-2 h-7 w-full" aria-hidden="true">
      <polyline fill="none" stroke="#6E95D1" strokeWidth="2" points={points} />
    </svg>
  );
}
