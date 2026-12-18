import * as React from "react";
import { cn } from "@/lib/utils";

type BadgeVariant =
  | "neutral"
  | "indigo"
  | "emerald"
  | "amber"
  | "rose"
  | "outline";

const badgeVariants: Record<BadgeVariant, string> = {
  neutral:
    "bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300 border-zinc-200/70 dark:border-zinc-700/70",
  indigo:
    "bg-indigo-50 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300 border-indigo-200/70 dark:border-indigo-500/30",
  emerald:
    "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300 border-emerald-200/70 dark:border-emerald-500/30",
  amber:
    "bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300 border-amber-200/70 dark:border-amber-500/30",
  rose:
    "bg-rose-50 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300 border-rose-200/70 dark:border-rose-500/30",
  outline:
    "bg-transparent text-zinc-600 dark:text-zinc-300 border-zinc-200 dark:border-zinc-700",
};

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant;
}

export function Badge({
  className,
  variant = "neutral",
  ...props
}: BadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium leading-tight whitespace-nowrap",
        badgeVariants[variant],
        className
      )}
      {...props}
    />
  );
}
