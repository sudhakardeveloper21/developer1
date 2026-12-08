"use client";

import { useCallback, useEffect, useRef } from "react";
import { cn } from "@/lib/utils";

export function OtpInput({
  length,
  value,
  onChange,
  disabled,
  idPrefix = "otp",
}: {
  length: number;
  value: string;
  onChange: (next: string) => void;
  disabled?: boolean;
  idPrefix?: string;
}) {
  const refs = useRef<Array<HTMLInputElement | null>>([]);
  const digits = value.padEnd(length, " ").slice(0, length).split("");

  const focusIndex = useCallback((index: number) => {
    const el = refs.current[index];
    if (el) {
      el.focus();
      el.select();
    }
  }, []);

  useEffect(() => {
    focusIndex(0);
  }, [focusIndex]);

  function applyDigits(nextDigits: string[]) {
    const joined = nextDigits.join("").replace(/\s/g, "").slice(0, length);
    onChange(joined);
  }

  function handleChange(index: number, char: string) {
    const digit = char.replace(/\D/g, "").slice(-1);
    const next = [...digits];
    next[index] = digit || " ";
    applyDigits(next);
    if (digit && index < length - 1) focusIndex(index + 1);
  }

  function handleKeyDown(index: number, key: string) {
    if (key === "Backspace") {
      if (digits[index]?.trim()) {
        const next = [...digits];
        next[index] = " ";
        applyDigits(next);
      } else if (index > 0) {
        focusIndex(index - 1);
        const next = [...digits];
        next[index - 1] = " ";
        applyDigits(next);
      }
    }
    if (key === "ArrowLeft" && index > 0) focusIndex(index - 1);
    if (key === "ArrowRight" && index < length - 1) focusIndex(index + 1);
  }

  function handlePaste(e: React.ClipboardEvent) {
    e.preventDefault();
    const pasted = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, length);
    if (!pasted) return;
    const next = pasted.padEnd(length, " ").split("");
    applyDigits(next);
    focusIndex(Math.min(pasted.length, length - 1));
  }

  return (
    <div className="flex justify-center gap-2 sm:gap-3" onPaste={handlePaste}>
      {digits.map((d, i) => (
        <input
          key={i}
          ref={(el) => {
            refs.current[i] = el;
          }}
          id={`${idPrefix}-${i}`}
          type="text"
          inputMode="numeric"
          autoComplete={i === 0 ? "one-time-code" : "off"}
          maxLength={1}
          disabled={disabled}
          aria-label={`Digit ${i + 1} of ${length}`}
          className={cn(
            "h-12 w-10 rounded-lg border border-brand-border bg-white text-center text-lg font-semibold text-brand-navy shadow-sm",
            "focus:border-brand-navy focus:outline-none focus:ring-2 focus:ring-brand-navy/20",
            disabled && "opacity-60",
          )}
          value={d.trim()}
          onChange={(e) => handleChange(i, e.target.value)}
          onKeyDown={(e) => handleKeyDown(i, e.key)}
        />
      ))}
    </div>
  );
}