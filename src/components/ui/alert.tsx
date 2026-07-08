import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

interface AlertProps {
  children: ReactNode;
  variant?: "error" | "success" | "info";
}

export function Alert({ children, variant = "info" }: AlertProps) {
  return (
    <div
      className={cn(
        "rounded-lg border px-4 py-3 text-sm",
        variant === "error" && "border-red-200 bg-red-50 text-red-800",
        variant === "success" && "border-emerald-200 bg-emerald-50 text-emerald-800",
        variant === "info" && "border-border bg-muted/40 text-foreground",
      )}
    >
      {children}
    </div>
  );
}
