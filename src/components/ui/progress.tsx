"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

const Progress = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement> & { value?: number; max?: number }
>(({ className, value = 0, max = 100, ...props }, ref) => (
  <div
    ref={ref}
    className={cn(
      "relative w-full overflow-hidden rounded-full bg-secondary",
      className
    )}
    {...props}
  >
    <div
      className="h-full w-full transition-all duration-300 bg-primary"
      style={{ transform: `scaleX(${Math.min(100, Math.max(0, value)) / 100})`, transformOrigin: "left" }}
    />
  </div>
));
Progress.displayName = "Progress";

export { Progress };