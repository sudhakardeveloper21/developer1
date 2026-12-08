"use client";

import { useEffect, useState } from "react";

type ToastMessage = {
  id: string;
  title?: string;
  description?: string;
};

let memoryState: ToastMessage[] = [];
const listeners = new Set<(toasts: ToastMessage[]) => void>();

function emit() {
  listeners.forEach((l) => l([...memoryState]));
}

export function toast(input: Omit<ToastMessage, "id">) {
  const id = crypto.randomUUID();
  memoryState = [...memoryState, { ...input, id }];
  emit();
  setTimeout(() => {
    memoryState = memoryState.filter((t) => t.id !== id);
    emit();
  }, 4000);
}

export function useToast() {
  const [toasts, setToasts] = useState<ToastMessage[]>(memoryState);

  useEffect(() => {
    listeners.add(setToasts);
    return () => {
      listeners.delete(setToasts);
    };
  }, []);

  const dismiss = (id: string) => {
    memoryState = memoryState.filter((t) => t.id !== id);
    emit();
  };

  return { toasts, dismiss, toast };
}