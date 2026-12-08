"use client";

import * as Toast from "@radix-ui/react-toast";
import { useToast } from "@/hooks/use-toast";

export function Toaster() {
  const { toasts, dismiss } = useToast();
  return (
    <Toast.Provider swipeDirection="right">
      {toasts.map((t) => (
        <Toast.Root
          key={t.id}
          className="fixed bottom-4 right-4 z-50 w-[360px] rounded-lg border border-brand-border bg-white p-4 shadow-lg"
          open
          onOpenChange={(open) => !open && dismiss(t.id)}
        >
          {t.title && <Toast.Title className="font-semibold">{t.title}</Toast.Title>}
          {t.description && (
            <Toast.Description className="mt-1 text-sm text-brand-dark/80">
              {t.description}
            </Toast.Description>
          )}
        </Toast.Root>
      ))}
      <Toast.Viewport />
    </Toast.Provider>
  );
}