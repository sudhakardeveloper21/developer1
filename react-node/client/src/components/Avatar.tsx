import { initials } from "../lib/format";

export function Avatar({
  name,
  src,
  size = 32,
}: {
  name: string;
  src?: string;
  size?: number;
}) {
  if (src) {
    return <img src={src} alt="" className="rounded-full object-cover" style={{ width: size, height: size }} />;
  }
  return (
    <span className="flex items-center justify-center rounded-full bg-[#163C6D] text-xs font-semibold text-white" style={{ width: size, height: size }}>
      {initials(name)}
    </span>
  );
}
