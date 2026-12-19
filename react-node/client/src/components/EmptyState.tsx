export function EmptyState({ title, message }: { title: string; message: string }) {
  return (
    <div className="rounded-3xl bg-white p-8 text-center">
      <h2 className="text-lg font-semibold text-[#163C6D]">{title}</h2>
      <p className="mt-2 text-sm text-[#475569]">{message}</p>
    </div>
  );
}
