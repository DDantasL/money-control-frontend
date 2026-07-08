import type { ReactNode } from "react";
import { cn, formatCurrency } from "@/lib/utils";
import type { LimitAlertLevel } from "@/types/dashboard";

interface CardProps {
  children: ReactNode;
  className?: string;
}

export function Card({ children, className }: CardProps) {
  return (
    <div className={cn("rounded-xl border border-border/70 bg-card p-4 shadow-sm", className)}>
      {children}
    </div>
  );
}

export function CardTitle({ children, className }: CardProps) {
  return <h3 className={cn("text-base font-semibold tracking-tight", className)}>{children}</h3>;
}

export function CardDescription({ children, className }: CardProps) {
  return <p className={cn("mt-0.5 text-xs text-muted-foreground", className)}>{children}</p>;
}

interface BadgeProps {
  children?: ReactNode;
  variant?: LimitAlertLevel;
}

export function AlertBadge({ children, variant = "ok" }: BadgeProps) {
  const styles: Record<LimitAlertLevel, string> = {
    ok: "bg-emerald-100 text-emerald-800",
    warning: "bg-amber-100 text-amber-800",
    exceeded: "bg-red-100 text-red-800",
  };

  const labels: Record<LimitAlertLevel, string> = {
    ok: "Dentro do limite",
    warning: "Atenção (80%+)",
    exceeded: "Limite ultrapassado",
  };

  return (
    <span className={cn("inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium", styles[variant])}>
      {children ?? labels[variant]}
    </span>
  );
}

interface StatCardProps {
  label: string;
  value: number;
  hint?: string;
}

export function StatCard({ label, value, hint }: StatCardProps) {
  return (
    <Card>
      <CardDescription>{label}</CardDescription>
      <p className="mt-1.5 text-xl font-bold">{formatCurrency(value)}</p>
      {hint && <p className="mt-0.5 text-xs text-muted-foreground">{hint}</p>}
    </Card>
  );
}
