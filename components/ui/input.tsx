"use client";

import * as React from "react";
import * as LabelPrimitive from "@radix-ui/react-label";
import { cn } from "@/lib/utils";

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

export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(
  ({ className, type, ...props }, ref) => (
    <input
      ref={ref}
      type={type}
      className={cn(
        "flex h-9 w-full rounded-md border border-border bg-surface px-3 py-1.5 text-sm text-foreground shadow-2xs transition-colors placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:border-ring aria-[invalid=true]:border-danger disabled:cursor-not-allowed disabled:opacity-50",
        className
      )}
      {...props}
    />
  )
);
Input.displayName = "Input";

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
