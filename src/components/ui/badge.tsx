import * as React from "react";
import { cn } from "@/lib/utils";

export interface BadgeProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: "default" | "secondary" | "outline";
}

export function Badge({
  className,
  variant = "default",
  ...props
}: BadgeProps) {
  return (
    <div
      className={cn(
        "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold transition-colors",
        variant === "default" && "border-transparent bg-emerald-500 text-emerald-950",
        variant === "secondary" && "border-transparent bg-emerald-50 text-emerald-900",
        variant === "outline" && "border-black/15 text-foreground",
        className
      )}
      {...props}
    />
  );
}
