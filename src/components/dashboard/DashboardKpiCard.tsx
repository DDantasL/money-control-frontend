import { Card } from "@/components/ui/card";
import { formatCurrency } from "@/lib/utils";

interface DashboardKpiCardProps {
  label: string;
  value: number;
  hint: string;
  accentColor: string;
  format?: "currency" | "integer" | "percent";
  displayValue?: string;
}

function formatKpiValue(
  value: number,
  format: "currency" | "integer" | "percent",
): string {
  if (format === "integer") return String(Math.round(value));
  if (format === "percent") {
    return `${value.toLocaleString("pt-BR", {
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    })}%`;
  }
  return formatCurrency(value);
}

export function DashboardKpiCard({
  label,
  value,
  hint,
  accentColor,
  format = "currency",
  displayValue,
}: DashboardKpiCardProps) {
  return (
    <Card className="p-3">
      <div className="flex items-start justify-between gap-1.5">
        <div className="min-w-0">
          <p className="text-[11px] leading-tight text-muted-foreground">{label}</p>
          <p className="mt-0.5 text-lg font-bold leading-tight tracking-tight text-foreground">
            {displayValue ?? formatKpiValue(value, format)}
          </p>
          <p className="mt-0.5 text-[10px] leading-tight text-muted-foreground">{hint}</p>
        </div>
        <span
          className="mt-0.5 h-1.5 w-1.5 shrink-0 rounded-full"
          style={{ backgroundColor: accentColor }}
          aria-hidden
        />
      </div>
    </Card>
  );
}
