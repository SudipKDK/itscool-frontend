"use client";

import * as React from "react";
import * as LabelPrimitive from "@radix-ui/react-label";
import { cn } from "@/lib/utils";
import { getCalendar } from "@/lib/dates";
import { formatBsDay } from "@/lib/bs";

export const Label = React.forwardRef<
  React.ComponentRef<typeof LabelPrimitive.Root>,
  React.ComponentPropsWithoutRef<typeof LabelPrimitive.Root>
>(({ className, ...props }, ref) => (
  <LabelPrimitive.Root
    ref={ref}
    className={cn("block text-xs font-medium text-foreground mb-1.5 select-none", className)}
    {...props}
  />
));
Label.displayName = "Label";

const inputClass =
  "flex h-9 w-full rounded-md border border-border bg-surface px-3 py-1.5 text-sm text-foreground shadow-2xs transition-colors placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:border-ring aria-[invalid=true]:border-danger disabled:cursor-not-allowed disabled:opacity-50";

export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(
  ({ className, type, ...props }, ref) =>
    type === "date" && getCalendar() === "BS" ? (
      <DateInputWithBs ref={ref} className={className} {...props} />
    ) : (
      <input ref={ref} type={type} className={cn(inputClass, className)} {...props} />
    )
);
Input.displayName = "Input";

/**
 * The browser's (AD) date picker showing the chosen day in Bikram Sambat inside the box, left of the picker icon;
 * the value stays AD yyyy-MM-dd. Layout-neutral: hidden in narrow fields (toolbars show the BS date in their heading).
 * shortcut: follows typing and picking, not programmatic changes like a form reset(); build a BS picker if that matters.
 */
const DateInputWithBs = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(({ className, onChange, ...props }, ref) => {
  const [value, setValue] = React.useState("");
  const [wide, setWide] = React.useState(false);
  const attach = React.useCallback(
    (el: HTMLInputElement | null) => {
      const forward = (v: HTMLInputElement | null) => (typeof ref === "function" ? ref(v) : ref && (ref.current = v));
      forward(el);
      if (!el) return;
      setValue(el.value); // react-hook-form fills its default in its ref, just above
      // Measured, not a CSS container query: a container gets no intrinsic width and collapses in flex toolbars.
      const ro = new ResizeObserver(() => setWide(el.offsetWidth >= 256));
      ro.observe(el);
      return () => {
        ro.disconnect();
        forward(null);
      };
    },
    [ref]
  );
  const bs = value ? formatBsDay(new Date(`${value}T00:00:00`)) : "";
  return (
    <div className="relative">
      <input
        ref={attach}
        type="date"
        className={cn(inputClass, className)}
        title={bs ? `${bs} BS` : undefined}
        {...props}
        onChange={(e) => {
          setValue(e.target.value);
          onChange?.(e);
        }}
      />
      {bs && wide && (
        <span aria-hidden className="pointer-events-none absolute right-10 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">
          {bs} BS
        </span>
      )}
    </div>
  );
});
DateInputWithBs.displayName = "DateInputWithBs";

export const Textarea = React.forwardRef<HTMLTextAreaElement, React.TextareaHTMLAttributes<HTMLTextAreaElement>>(
  ({ className, ...props }, ref) => (
    <textarea
      ref={ref}
      className={cn(
        "flex min-h-20 w-full rounded-md border border-border bg-surface px-3 py-2 text-sm text-foreground shadow-2xs transition-colors placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:border-ring aria-[invalid=true]:border-danger disabled:cursor-not-allowed disabled:opacity-50",
        className
      )}
      {...props}
    />
  )
);
Textarea.displayName = "Textarea";

/**
 * Label + control + inline message. Wires the single child control to its label and message
 * (id, aria-invalid, aria-describedby, aria-required), so every form is accessible by default.
 */
export function FormField({
  label,
  htmlFor,
  error,
  hint,
  required,
  className,
  children,
}: {
  label?: string;
  htmlFor?: string;
  error?: string;
  hint?: string;
  required?: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  const autoId = React.useId();
  const child = React.Children.count(children) === 1 && React.isValidElement<Record<string, unknown>>(children) ? children : null;
  const id = htmlFor ?? (child?.props.id as string | undefined) ?? autoId;
  const messageId = `${id}-message`;
  const message = error ?? hint;
  const control = child
    ? React.cloneElement(child, {
        id,
        "aria-invalid": error ? true : child.props["aria-invalid"],
        "aria-describedby": [child.props["aria-describedby"], message ? messageId : null].filter(Boolean).join(" ") || undefined,
        "aria-required": required || child.props["aria-required"],
      })
    : children;

  return (
    <div className={cn("space-y-1", className)}>
      {label && (
        <Label htmlFor={id}>
          {label}
          {required && (
            <span className="ml-0.5 text-danger" aria-hidden>
              *
            </span>
          )}
        </Label>
      )}
      {control}
      {message && (
        <p id={messageId} className={cn("text-xs", error ? "text-danger" : "text-muted-foreground")} role={error ? "alert" : undefined}>
          {message}
        </p>
      )}
    </div>
  );
}
