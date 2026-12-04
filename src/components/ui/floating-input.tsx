import * as React from "react";

import { cn } from "@/lib/utils";

export interface FloatingInputProps extends React.ComponentProps<"input"> {
  label: string;
  error?: string;
  endAdornment?: React.ReactNode;
}

/**
 * Minimal input with a floating label. No placeholder clutter — the label
 * itself animates into the border when the field is focused or filled.
 */
export const FloatingInput = React.forwardRef<HTMLInputElement, FloatingInputProps>(
  function FloatingInput({ className, label, error, endAdornment, id, ...props }, ref) {
    const generatedId = React.useId();
    const inputId = id ?? generatedId;

    return (
      <div className="w-full">
        <div className="relative">
          <input
            id={inputId}
            ref={ref}
            placeholder=" "
            aria-invalid={error ? true : undefined}
            className={cn(
              "peer bg-background text-foreground h-14 w-full rounded-2xl border px-4 pt-5 pb-1.5 text-sm outline-none transition-all",
              "focus:border-accent focus:ring-accent/15 focus:ring-4",
              error && "border-destructive focus:border-destructive focus:ring-destructive/15",
              endAdornment && "pr-12",
              className,
            )}
            {...props}
          />
          <label
            htmlFor={inputId}
            className={cn(
              "text-muted-foreground pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-sm transition-all",
              "peer-focus:text-accent peer-focus:top-4 peer-focus:text-[11px] peer-focus:font-medium",
              "peer-[:not(:placeholder-shown)]:top-4 peer-[:not(:placeholder-shown)]:text-[11px] peer-[:not(:placeholder-shown)]:font-medium",
            )}
          >
            {label}
          </label>
          {endAdornment ? (
            <div className="absolute top-1/2 right-3 -translate-y-1/2">{endAdornment}</div>
          ) : null}
        </div>
        {error ? <p className="text-destructive mt-1.5 pl-1 text-xs">{error}</p> : null}
      </div>
    );
  },
);
