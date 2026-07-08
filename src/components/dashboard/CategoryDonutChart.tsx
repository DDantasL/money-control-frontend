import { useMemo } from "react";
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";

import { CHART_COLORS } from "@/constants/chartColors";
import { formatCurrency, formatCurrencyCompact } from "@/lib/utils";

interface CategoryDonutChartProps {
  categories: { category: string; total: number }[];
  totalSpent: number;
}

function CategoryLegend({ items }: { items: { name: string; fill: string }[] }) {
  return (
    <div className="mt-3 w-full sm:mt-4">
      <div className="grid w-full grid-cols-3 gap-x-1 gap-y-2 sm:gap-x-3 sm:gap-y-2.5">
        {items.map((item) => (
          <div
            key={item.name}
            className="flex min-w-0 flex-col items-center gap-1 px-0.5 text-center sm:gap-1.5"
          >
            <span
              className="h-2 w-2 shrink-0 rounded-full sm:h-2.5 sm:w-2.5"
              style={{ backgroundColor: item.fill }}
              aria-hidden
            />
            <span className="w-full break-words text-[10px] leading-tight text-foreground sm:text-xs">
              {item.name}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function CategoryDonutChart({ categories, totalSpent }: CategoryDonutChartProps) {
  const chartData = useMemo(
    () =>
      categories.map((item, index) => ({
        name: item.category,
        value: item.total,
        fill: CHART_COLORS[index % CHART_COLORS.length],
      })),
    [categories],
  );

  if (chartData.length === 0) {
    return (
      <p className="flex h-32 items-center justify-center text-sm text-muted-foreground">
        Nenhum gasto registrado neste mês.
      </p>
    );
  }

  return (
    <div className="w-full min-w-0 max-w-full overflow-hidden">
      <div className="relative mx-auto aspect-square w-full max-w-[14rem] sm:max-w-[16rem] md:max-w-[18rem] lg:max-w-[20rem]">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={chartData}
              dataKey="value"
              nameKey="name"
              cx="50%"
              cy="50%"
              innerRadius="56%"
              outerRadius="80%"
              paddingAngle={2}
              strokeWidth={0}
            >
              {chartData.map((entry) => (
                <Cell key={entry.name} fill={entry.fill} />
              ))}
            </Pie>
            <Tooltip formatter={(value: number) => formatCurrency(value)} />
          </PieChart>
        </ResponsiveContainer>

        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-xs text-muted-foreground sm:text-sm">Total</span>
          <span className="mt-0.5 text-xl font-bold tracking-tight text-foreground sm:text-2xl md:text-3xl">
            {formatCurrencyCompact(totalSpent)}
          </span>
        </div>
      </div>

      <CategoryLegend items={chartData} />
    </div>
  );
}
