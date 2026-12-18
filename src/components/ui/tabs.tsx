"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

interface TabsProps {
  value: string;
  onValueChange: (value: string) => void;
  defaultValue?: string;
  className?: string;
  children: React.ReactNode;
}

interface TabsListProps {
  children: React.ReactNode;
  className?: string;
}

interface TabsTriggerProps {
  value: string;
  children: React.ReactNode;
  className?: string;
  disabled?: boolean;
  asChild?: boolean;
}

interface TabsContentProps {
  value: string;
  children: React.ReactNode;
  className?: string;
}

export function Tabs({ value, onValueChange, className }: TabsProps) {
  return (
    <div className={cn("flex flex-col", className)} data-state={value ? "active" : "inactive"}>
      {typeof value === "string" && (
        <div className="border-b border-border">
          <nav className="flex -mb-px">
            {Array.from(document.querySelectorAll(`[data-tabs-trigger]`)).map((trigger, index) => {
              const tabValue = trigger.getAttribute("data-tabs-trigger");
              if (!tabValue) return null;
              return (
                <button
                  key={tabValue}
                  data-tabs-trigger={tabValue}
                  onClick={() => onValueChange(tabValue)}
                  className={cn(
                    "inline-flex items-center justify-center whitespace-nowrap border-b-2 px-4 py-2 text-sm font-medium transition-colors",
                    value === tabValue
                      ? "border-walnut text-walnut"
                      : "border-transparent text-muted-foreground hover:text-foreground hover:border-border"
                  )}
                >
                  {Array.from(trigger.childNodes).map((child, i) => 
                    child.nodeType === Node.TEXT_NODE 
                      ? <React.Fragment key={i}>{child.textContent}</React.Fragment>
                      : <React.Fragment key={i}>{child as any}</React.Fragment>
                  )}
                </button>
              );
            })}
          </nav>
        </div>
      )}
    </div>
  );
}

export function TabsList({ children, className }: TabsListProps) {
  return <div className={cn("flex space-x-4 rounded-lg bg-muted p-1", className)}>{children}</div>;
}

export function TabsTrigger({ value, children, className }: TabsTriggerProps) {
  return (
    <button
      data-tabs-trigger={value}
      className={cn(
        "inline-flex items-center justify-center whitespace-nowrap rounded-md px-3 py-1.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 data-[state=active]:border-b-2 data-[state=active]:border-walnut data-[state=active]:text-walnut",
        className
      )}
    >
      {children}
    </button>
  );
}

export function TabsContent({ value, children, className }: TabsContentProps) {
  return (
    <div data-tabs-content={value} className={cn("space-y-4", className)}>
      {children}
    </div>
  );
}