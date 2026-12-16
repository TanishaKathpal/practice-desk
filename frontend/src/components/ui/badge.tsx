import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium leading-4",
  {
    variants: {
      variant: {
        neutral:
          "border-[var(--pd-status-queued-border)] bg-[var(--pd-status-queued-bg)] text-[var(--pd-status-queued-text)]",
        ready:
          "border-[var(--pd-status-ready-border)] bg-[var(--pd-status-ready-bg)] text-[var(--pd-status-ready-text)]",
        processing:
          "border-[var(--pd-status-processing-border)] bg-[var(--pd-status-processing-bg)] text-[var(--pd-status-processing-text)]",
        warning:
          "border-[var(--pd-status-warning-border)] bg-[var(--pd-status-warning-bg)] text-[var(--pd-status-warning-text)]",
        failed:
          "border-[var(--pd-status-failed-border)] bg-[var(--pd-status-failed-bg)] text-[var(--pd-status-failed-text)]",
        accent: "border-indigo-200 bg-accent-soft text-accent",
      },
    },
    defaultVariants: {
      variant: "neutral",
    },
  },
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}
