import { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode, SelectHTMLAttributes, TextareaHTMLAttributes, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Eye, EyeOff, X } from "lucide-react";
import { formatINR, labelize } from "../lib/format";
import { Sparkline } from "./Sparkline";

export function Button({
  variant = "primary",
  className = "",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "secondary" | "ghost" | "danger" }) {
  const styles = {
    primary: "bg-[#163C6D] text-white hover:bg-[#12325c]",
    secondary: "border border-[#E1DFE2] bg-white text-[#101D30] hover:bg-[#F3F4F8]",
    ghost: "text-[#163C6D] hover:bg-[#F6EDED]",
    danger: "bg-[#DC2626] text-white hover:bg-[#b91c1c]",
  }[variant];
  return (
    <button
      className={`inline-flex min-h-10 items-center justify-center rounded-lg px-3.5 text-sm font-medium transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-60 ${styles} ${className}`}
      {...props}
    />
  );
}

export function Field({ label, hint, error, required, children }: { label: string; hint?: string; error?: string; required?: boolean; children: ReactNode }) {
  return (
    <label className="block text-[13px] font-medium text-[#101D30]">
      {label}
      {required ? <span className="text-[#DC2626]"> *</span> : null}
      <div className="mt-1.5">{children}</div>
      {hint ? <p className="mt-1 text-xs text-[#64748B]">{hint}</p> : null}
      {error ? <p className="mt-1 text-xs text-[#DC2626]">{error}</p> : null}
    </label>
  );
}

const control = "h-10 w-full rounded-lg border border-[#E1DFE2] bg-white px-3 text-sm text-[#101D30] placeholder:text-[#5B6778]";

export function Input(props: InputHTMLAttributes<HTMLInputElement>) {
  return <input className={`${control} ${props.className || ""}`} {...props} />;
}

export function PasswordInput(props: InputHTMLAttributes<HTMLInputElement>) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="relative">
      <input className={`${control} pr-10 ${props.className || ""}`} {...props} type={visible ? "text" : "password"} />
      <button type="button" className="absolute right-2 top-1/2 -translate-y-1/2 text-[#64748B]" onClick={() => setVisible(!visible)} aria-label={visible ? "Hide password" : "Show password"}>
        {visible ? <EyeOff size={16} /> : <Eye size={16} />}
      </button>
    </div>
  );
}

export function CurrencyInput(props: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <div className="relative">
      <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-[#64748B]">₹</span>
      <input className={`${control} pl-7 tabular ${props.className || ""}`} inputMode="decimal" {...props} />
    </div>
  );
}

export function Textarea(props: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={`min-h-24 w-full rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-sm ${props.className || ""}`} {...props} />;
}

export function Select(props: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select className={`${control} ${props.className || ""}`} {...props} />;
}

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <section className={`rounded-xl border border-[#E1DFE2] bg-white p-5 shadow-[0_1px_2px_rgba(16,29,48,0.04)] ${className}`}>{children}</section>;
}

export function PageHeader({ title, description, actions }: { title: string; description?: string; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
      <div>
        <h1 className="text-[28px] font-semibold tracking-tight text-[#101D30]">{title}</h1>
        {description ? <p className="mt-1 text-sm text-[#5B6778]">{description}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap gap-2">{actions}</div> : null}
    </div>
  );
}

export function MetricCard({
  label,
  value,
  hint,
  icon,
  change,
  sparkline,
  action,
}: {
  label: string;
  value: ReactNode;
  hint?: string;
  icon?: ReactNode;
  change?: { label: string; direction: "up" | "down" | "flat" } | null;
  sparkline?: number[];
  action?: ReactNode;
}) {
  return (
    <article className="rounded-xl border border-[#E1DFE2] bg-white p-4">
      <div className="flex items-start justify-between gap-3">
        <p className="text-xs font-medium uppercase tracking-wide text-[#5B6778]">{label}</p>
        {icon ? <span className="text-[#163C6D]">{icon}</span> : null}
      </div>
      <p className="mt-2 text-2xl font-semibold tabular text-[#101D30]">{value}</p>
      {change ? <p className={`mt-1 text-xs ${change.direction === "up" ? "text-[#15803D]" : change.direction === "down" ? "text-[#DC2626]" : "text-[#64748B]"}`}>{change.label}</p> : null}
      {sparkline?.length ? <Sparkline values={sparkline} /> : null}
      {hint ? <p className="mt-1 text-xs text-[#64748B]">{hint}</p> : null}
      {action ? <div className="mt-3">{action}</div> : null}
    </article>
  );
}

export function StatusBadge({ value }: { value?: string }) {
  const raw = String(value || "unknown");
  const tone = /paid|active|completed|approved|released|converted/.test(raw)
    ? "bg-emerald-50 text-[#15803D]"
    : /overdue|rejected|cancelled|failed|lost|deleted/.test(raw)
      ? "bg-red-50 text-[#DC2626]"
      : /pending|review|hold|partial|new/.test(raw)
        ? "bg-amber-50 text-[#B45309]"
        : "bg-[#DCE5F5] text-[#163C6D]";
  return <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium capitalize ${tone}`}>{labelize(raw)}</span>;
}

export function EmptyState({ title, message, action }: { title: string; message: string; action?: ReactNode }) {
  return (
    <div className="rounded-xl border border-dashed border-[#E2E8F0] bg-white px-6 py-10 text-center">
      <h2 className="text-base font-semibold text-[#0F172A]">{title}</h2>
      <p className="mt-2 text-sm text-[#475569]">{message}</p>
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="rounded-xl border border-red-100 bg-white px-6 py-8">
      <h2 className="text-base font-semibold text-[#DC2626]">Unable to load this screen</h2>
      <p className="mt-2 text-sm text-[#475569]">{message}</p>
      {onRetry ? <Button className="mt-4" onClick={onRetry}>Retry</Button> : null}
    </div>
  );
}

export function Skeleton({ className = "" }: { className?: string }) {
  return <div className={`animate-pulse rounded-lg bg-slate-200 ${className}`} />;
}

export function LoadingState() {
  return (
    <div className="space-y-4" aria-busy="true" aria-live="polite">
      <Skeleton className="h-8 w-56" />
      <div className="grid gap-4 md:grid-cols-4">
        <Skeleton className="h-24" />
        <Skeleton className="h-24" />
        <Skeleton className="h-24" />
        <Skeleton className="h-24" />
      </div>
      <Skeleton className="h-64" />
    </div>
  );
}

export function Avatar({ name }: { name: string }) {
  return (
    <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#163C6D] text-xs font-semibold text-white">
      {name.slice(0, 2).toUpperCase()}
    </span>
  );
}

export function Modal({
  open,
  title,
  description,
  onClose,
  children,
  footer,
  size = "standard",
}: {
  open: boolean;
  title: string;
  description?: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  size?: "small" | "standard" | "complex";
}) {
  const panel = useRef<HTMLDivElement>(null);
  const previous = useRef<HTMLElement | null>(null);
  const width = size === "small" ? "max-w-[440px]" : size === "complex" ? "max-w-[860px]" : "max-w-[580px]";

  useEffect(() => {
    if (!open) return;
    previous.current = document.activeElement as HTMLElement | null;
    const node = panel.current;
    const focusable = node?.querySelectorAll<HTMLElement>("button, [href], input, select, textarea, [tabindex]:not([tabindex='-1'])");
    focusable?.[0]?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
      if (event.key !== "Tab" || !focusable?.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      previous.current?.focus();
    };
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-[#102846]/45 p-0 sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-labelledby="modal-title">
      <div ref={panel} className={`modal-enter flex max-h-[100vh] w-full flex-col bg-white shadow-xl sm:max-h-[90vh] sm:rounded-2xl ${width}`}>
        <div className="flex items-start justify-between gap-3 border-b border-[#E2E8F0] px-5 py-4">
          <div>
            <h2 id="modal-title" className="text-lg font-semibold text-[#0F172A]">{title}</h2>
            {description ? <p className="mt-1 text-sm text-[#64748B]">{description}</p> : null}
          </div>
          <button type="button" className="rounded-md p-1 text-[#64748B]" onClick={onClose} aria-label="Close"><X size={16} /></button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">{children}</div>
        {footer ? <div className="flex justify-end gap-2 border-t border-[#E2E8F0] px-5 py-3">{footer}</div> : null}
      </div>
    </div>
  );
}

export type SearchOption = { value: string; label: string; hint?: string };

export function SearchSelect({
  name,
  label,
  options,
  value,
  onChange,
  required,
  placeholder = "Search",
}: {
  name: string;
  label: string;
  options: SearchOption[];
  value?: string;
  onChange?: (value: string) => void;
  required?: boolean;
  placeholder?: string;
}) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [internal, setInternal] = useState(value || "");
  useEffect(() => {
    if (value !== undefined) setInternal(value);
  }, [value]);
  const selected = options.find((option) => option.value === internal);
  const filtered = useMemo(() => {
    const q = query.toLowerCase();
    return options.filter((option) => `${option.label} ${option.hint || ""}`.toLowerCase().includes(q)).slice(0, 12);
  }, [options, query]);

  function choose(next: string) {
    setInternal(next);
    onChange?.(next);
    setOpen(false);
    setQuery("");
  }

  return (
    <Field label={label} required={required}>
      <input type="hidden" name={name} value={internal} required={required} />
      <div className="relative">
        <Input
          value={open ? query : selected ? `${selected.label}${selected.hint ? ` · ${selected.hint}` : ""}` : ""}
          placeholder={placeholder}
          onFocus={() => setOpen(true)}
          onChange={(event) => {
            setQuery(event.target.value);
            setOpen(true);
          }}
          autoComplete="off"
        />
        {open ? (
          <ul className="absolute z-30 mt-1 max-h-56 w-full overflow-auto rounded-lg border border-[#E2E8F0] bg-white py-1 shadow-md">
            {filtered.length === 0 ? <li className="px-3 py-2 text-sm text-[#64748B]">No matching records</li> : null}
            {filtered.map((option) => (
              <li key={option.value}>
                <button
                  type="button"
                  className="block w-full px-3 py-2 text-left text-sm hover:bg-[#F8FAFC]"
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => choose(option.value)}
                >
                  <span className="font-medium">{option.label}</span>
                  {option.hint ? <span className="ml-2 text-xs text-[#64748B]">{option.hint}</span> : null}
                </button>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </Field>
  );
}

const ACCEPT = ".pdf,.doc,.docx,.xls,.xlsx,.csv,.png,.jpg,.jpeg,.webp,.txt,.zip,.mp4,.mov,.webm";

export function FileUploader({ name = "file", label = "Upload file", required }: { name?: string; label?: string; required?: boolean }) {
  const [fileName, setFileName] = useState("");
  return (
    <Field label={label} required={required}>
      <label className="flex min-h-24 cursor-pointer flex-col items-center justify-center rounded-lg border border-dashed border-[#E2E8F0] bg-[#F8FAFC] px-4 py-5 text-sm text-[#475569]">
        <span>{fileName || "Drop a file here or browse"}</span>
        <input
          name={name}
          type="file"
          required={required}
          accept={ACCEPT}
          className="sr-only"
          onChange={(event) => setFileName(event.target.files?.[0]?.name || "")}
        />
      </label>
    </Field>
  );
}

export function MultiFileUploader({
  name = "files",
  label = "Attachments",
  files,
  onChange,
  progress,
}: {
  name?: string;
  label?: string;
  files: File[];
  onChange: (files: File[]) => void;
  progress?: number;
}) {
  return (
    <Field label={label}>
      <label className="flex min-h-24 cursor-pointer flex-col items-center justify-center rounded-lg border border-dashed border-[#E2E8F0] bg-[#F8FAFC] px-4 py-5 text-sm text-[#475569]">
        <span>Drop files here or browse</span>
        <input
          data-upload-name={name}
          type="file"
          multiple
          accept={ACCEPT}
          className="sr-only"
          onChange={(event) => onChange([...files, ...Array.from(event.target.files || [])])}
        />
      </label>
      {files.length ? (
        <ul className="mt-3 space-y-2 text-sm">
          {files.map((file, index) => (
            <li key={`${file.name}-${index}`} className="flex items-center justify-between gap-3 rounded-lg border border-[#E2E8F0] px-3 py-2">
              <span>{file.name} · {(file.size / 1024).toFixed(1)} KB{file.type.startsWith("image/") ? " · preview ready" : ""}</span>
              <button type="button" className="text-[#163C6D]" onClick={() => onChange(files.filter((_, item) => item !== index))}>Remove</button>
            </li>
          ))}
        </ul>
      ) : null}
      {typeof progress === "number" ? <p className="mt-2 text-xs text-[#64748B]">Upload {progress}%</p> : null}
    </Field>
  );
}

export function DataTable({
  rows,
  columns,
  detailBase,
  idKey = "publicId",
}: {
  rows: Array<Record<string, unknown>>;
  columns: Array<{ key: string; label: string; status?: boolean; money?: boolean }>;
  detailBase?: string;
  idKey?: string;
}) {
  return (
    <div className="overflow-x-auto rounded-xl border border-[#E2E8F0] bg-white">
      <table className="min-w-full text-left text-[13px]">
        <thead className="sticky top-0 border-b border-[#E2E8F0] bg-[#F8FAFC] text-[#64748B]">
          <tr>
            {columns.map((column) => <th key={column.key} className="px-4 py-3 font-medium">{column.label}</th>)}
            {detailBase ? <th className="px-4 py-3 font-medium"> </th> : null}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, index) => {
            const id = String(row[idKey] || row.id || index);
            const rowKey = String(row.id || `${id}-${index}`);
            return (
              <tr key={rowKey} className="border-b border-[#E2E8F0] last:border-0 hover:bg-[#F7F9FC]">
                {columns.map((column) => (
                  <td key={column.key} className={`px-4 py-3 ${column.money ? "tabular" : ""}`}>
                    {column.status ? <StatusBadge value={String(row[column.key] ?? "")} /> : column.money ? formatINR(row[column.key]) : String(row[column.key] ?? "—")}
                  </td>
                ))}
                {detailBase ? <td className="px-4 py-3"><Link className="inline-flex min-h-10 items-center rounded-lg bg-[#163C6D] px-3.5 text-sm font-medium text-white" to={`${detailBase}/${id}`}>Open</Link></td> : null}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export function Tabs({ tabs, value, onChange }: { tabs: Array<{ id: string; label: string }>; value: string; onChange: (id: string) => void }) {
  return (
    <div className="flex flex-wrap gap-1 rounded-lg border border-[#E2E8F0] bg-white p-1" role="tablist">
      {tabs.map((tab) => (
        <button key={tab.id} type="button" role="tab" aria-selected={value === tab.id} className={`rounded-md px-3 py-1.5 text-sm ${value === tab.id ? "bg-[#163C6D] text-white" : "text-[#475569] hover:bg-[#F8FAFC]"}`} onClick={() => onChange(tab.id)}>
          {tab.label}
        </button>
      ))}
    </div>
  );
}

export function ProgressBar({ value }: { value: number }) {
  const width = Math.max(0, Math.min(100, value));
  return (
    <div className="h-2 overflow-hidden rounded-full bg-[#E2E8F0]" role="progressbar" aria-valuenow={width} aria-valuemin={0} aria-valuemax={100}>
      <div className="h-full bg-[#163C6D]" style={{ width: `${width}%` }} />
    </div>
  );
}

export function ConfirmDialog({ open, title, message, confirmLabel = "Confirm", onConfirm, onClose }: { open: boolean; title: string; message: string; confirmLabel?: string; onConfirm: () => void; onClose: () => void }) {
  return (
    <Modal open={open} title={title} onClose={onClose}>
      <p className="text-sm text-[#475569]">{message}</p>
      <div className="mt-5 flex justify-end gap-2">
        <Button type="button" variant="secondary" onClick={onClose}>Cancel</Button>
        <Button type="button" variant="danger" onClick={onConfirm}>{confirmLabel}</Button>
      </div>
    </Modal>
  );
}

export function maskEmail(email: string) {
  const [local, domain] = email.split("@");
  if (!domain) return "***";
  return `${local.slice(0, 1)}***@${domain}`;
}
