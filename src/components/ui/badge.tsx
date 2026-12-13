"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

const Badge = React.forwardRef<
  HTMLSpanElement,
  React.HTMLAttributes<HTMLSpanElement> & { variant?: "default" | "secondary" | "outline"; size?: "default" | "sm" | "lg" }
>(({ className, variant = "default", size = "default", ...props }, ref) => (
  <span
    ref={ref}
    className={cn(
      "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2",
      "border-transparent",
      "shadow-sm",
      {
        default: "bg-primary text-primary-foreground hover:bg-primary/80",
        secondary: "bg-secondary text-secondary-foreground hover:bg-secondary/80",
        outline: "text-foreground border border-border",
      }[variant],
      {
        default: "h-auto px-2.5 py-0.5 text-xs",
        sm: "h-5 px-2 text-xs",
        lg: "h-8 px-3 text-sm font-normal",
      }[size],
      className
    )}
    {...props}
  />
));
Badge.displayName = "Badge";

export { Badge };