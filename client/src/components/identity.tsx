import { initials } from "../lib/format";

export function EmployeeAvatar({ name, src, size = 40 }: { name: string; src?: string; size?: number }) {
  if (src) {
    return <img src={src} alt="" className="rounded-full object-cover" style={{ width: size, height: size }} />;
  }
  return (
    <span className="inline-flex items-center justify-center rounded-full bg-[#163C6D] text-xs font-semibold text-white" style={{ width: size, height: size }}>
      {initials(name)}
    </span>
  );
}

export function ClientLogo({ name, src, size = 40 }: { name: string; src?: string; size?: number }) {
  if (src) {
    return (
      <span className="inline-flex items-center justify-center overflow-hidden rounded-lg border border-[#E1DFE2] bg-white" style={{ width: size, height: size }}>
        <img src={src} alt="" className="max-h-full max-w-full object-contain" />
      </span>
    );
  }
  return (
    <span className="inline-flex items-center justify-center rounded-lg bg-[#DCE5F5] text-xs font-semibold text-[#163C6D]" style={{ width: size, height: size }}>
      {initials(name)}
    </span>
  );
}
