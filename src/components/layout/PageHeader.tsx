import { ChevronLeft, ChevronRight } from "lucide-react";
import type { ReactNode } from "react";

import { useMonthYear } from "@/context/MonthContext";
import { formatMonthYear } from "@/lib/utils";

function shiftMonth(monthYear: string, delta: number): string {
  const [year, month] = monthYear.split("-").map(Number);
  const date = new Date(year, month - 1 + delta, 1);
  const nextMonth = String(date.getMonth() + 1).padStart(2, "0");
  return `${date.getFullYear()}-${nextMonth}`;
}

function isCurrentMonth(monthYear: string): boolean {
  const now = new Date();
  const current = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  return monthYear === current;
}

interface PageHeaderProps {
  title: string;
  description?: string;
  showMonthPicker?: boolean;
  actions?: ReactNode;
}

export function PageHeader({
  title,
  description,
  showMonthPicker = true,
  actions,
}: PageHeaderProps) {
  const { monthYear, setMonthYear } = useMonthYear();
  const subtitle =
    description ??
    `${formatMonthYear(monthYear)}${isCurrentMonth(monthYear) ? " · Mês atual" : ""}`;

  return (
    <div className="mb-5 flex min-w-0 max-w-full flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
      <div className="min-w-0">
        <h1 className="text-xl font-bold tracking-tight text-foreground">{title}</h1>
        <p className="mt-1 text-sm capitalize text-muted-foreground">{subtitle}</p>
      </div>

      {(showMonthPicker || actions) && (
        <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:items-center">
          {actions}
          {showMonthPicker && (
            <div className="flex w-full items-center gap-1 rounded-xl border bg-card px-2 py-1.5 shadow-sm sm:w-auto">
              <button
                type="button"
                onClick={() => setMonthYear(shiftMonth(monthYear, -1))}
                className="rounded-lg p-2 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                aria-label="Mês anterior"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <span className="min-w-0 flex-1 text-center text-sm font-medium capitalize text-foreground sm:min-w-[9.5rem] sm:flex-none">
                {formatMonthYear(monthYear)}
              </span>
              <button
                type="button"
                onClick={() => setMonthYear(shiftMonth(monthYear, 1))}
                className="rounded-lg p-2 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                aria-label="Próximo mês"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export function formatPeriodLabel(monthYear: string): string {
  const formatted = formatMonthYear(monthYear);
  const capitalized = formatted.charAt(0).toUpperCase() + formatted.slice(1);
  return isCurrentMonth(monthYear) ? `${capitalized} · Mês atual` : capitalized;
}
