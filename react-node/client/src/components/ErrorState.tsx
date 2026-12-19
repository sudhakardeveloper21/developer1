export function ErrorState({ message }: { message: string }) {
  return <p className="rounded-2xl bg-white p-4 text-sm text-red-700">{message}</p>;
}
