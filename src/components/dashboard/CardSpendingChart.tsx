import { useMemo } from "react";

import { CHART_COLORS } from "@/constants/chartColors";
import {
  DataTable,
  DataTableBody,
  DataTableCell,
  DataTableHead,
  DataTableHeader,
  DataTableHeadRow,
  DataTableRow,
} from "@/components/ui/data-table";
import { cn, formatCurrency } from "@/lib/utils";
import type { CardSpending } from "@/types/dashboard";

interface CardSpendingChartProps {
  cards: CardSpending[];
}

function getChartScaleMax(maxValue: number): number {
  if (maxValue <= 0) return 1000;

  const rough = maxValue * 1.12;
  const magnitude = 10 ** Math.floor(Math.log10(rough));
  const normalized = rough / magnitude;

  let nice: number;
  if (normalized <= 1.5) nice = 1.5;
  else if (normalized <= 2) nice = 2;
  else if (normalized <= 3) nice = 3;
  else if (normalized <= 4.5) nice = 4.5;
  else if (normalized <= 6) nice = 6;
  else nice = 10;

  return nice * magnitude;
}

function formatAxisValue(value: number): string {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
    maximumFractionDigits: 0,
  }).format(value);
}

export function CardSpendingChart({ cards }: CardSpendingChartProps) {
  const chartItems = useMemo(
    () =>
      cards.map((item, index) => ({
        ...item,
        fill: CHART_COLORS[index % CHART_COLORS.length],
      })),
    [cards],
  );

  const scaleMax = useMemo(
    () => getChartScaleMax(Math.max(...chartItems.map((item) => item.total), 0)),
    [chartItems],
  );

  const axisTicks = useMemo(
    () => [0, scaleMax * 0.25, scaleMax * 0.5, scaleMax * 0.75, scaleMax],
    [scaleMax],
  );

  if (chartItems.length === 0) {
    return (
      <p className="flex h-32 items-center justify-center text-sm text-muted-foreground">
        Nenhum gasto por cartão neste mês.
      </p>
    );
  }

  return (
    <div className="w-full min-w-0 max-w-full">
      <div className="space-y-2">
        {chartItems.map((item) => {
          const widthPercent = Math.max((item.total / scaleMax) * 100, item.total > 0 ? 1.5 : 0);

          return (
            <div
              key={item.card_id}
              className="grid grid-cols-[minmax(4.5rem,5.5rem)_minmax(0,1fr)] items-center gap-1.5 sm:grid-cols-[minmax(5.5rem,6.5rem)_minmax(0,1fr)] sm:gap-2"
            >
              <div className="min-w-0 text-right leading-tight">
                <p className="truncate text-[10px] text-foreground sm:text-[11px]">{item.user_name}</p>
                <p className="truncate text-xs font-semibold text-foreground">{item.card_name}</p>
              </div>

              <div className="relative h-6 min-w-0 sm:h-7">
                <div className="absolute inset-y-0.5 inset-x-0 rounded-full bg-[#e8edf3]" />
                <div
                  className="absolute inset-y-0.5 left-0 rounded-full transition-all"
                  style={{ width: `${widthPercent}%`, backgroundColor: item.fill }}
                />
              </div>
            </div>
          );
        })}
      </div>

      <div className="mt-1.5 grid grid-cols-[minmax(4.5rem,5.5rem)_minmax(0,1fr)] gap-1.5 sm:mt-2 sm:grid-cols-[minmax(5.5rem,6.5rem)_minmax(0,1fr)] sm:gap-2">
        <div />
        <div className="flex min-w-0 justify-between text-[9px] text-muted-foreground sm:text-[10px]">
          {axisTicks.map((tick, index) => (
            <span
              key={tick}
              className={cn(
                "shrink-0",
                index > 0 && index < axisTicks.length - 1 && "hidden sm:inline",
              )}
            >
              {formatAxisValue(tick)}
            </span>
          ))}
        </div>
      </div>

      <DataTable className="mt-2 max-w-full sm:mt-3" minWidth="min-w-0 sm:min-w-[20rem]">
        <DataTableHeader>
          <DataTableHeadRow>
            <DataTableHead>Dono</DataTableHead>
            <DataTableHead>Cartão</DataTableHead>
            <DataTableHead>Total</DataTableHead>
            <DataTableHead className="hidden sm:table-cell">%</DataTableHead>
            <DataTableHead>Lanç.</DataTableHead>
          </DataTableHeadRow>
        </DataTableHeader>
        <DataTableBody>
          {chartItems.map((card) => (
            <DataTableRow key={card.card_id}>
              <DataTableCell className="max-w-[4.5rem] truncate sm:max-w-none">
                {card.user_name}
              </DataTableCell>
              <DataTableCell className="max-w-[5.5rem] truncate font-semibold sm:max-w-none">
                {card.card_name}
              </DataTableCell>
              <DataTableCell className="whitespace-nowrap">
                {formatCurrency(card.total)}
              </DataTableCell>
              <DataTableCell className="hidden whitespace-nowrap sm:table-cell">
                {Number.isInteger(card.percentage)
                  ? `${card.percentage}%`
                  : `${card.percentage.toFixed(1)}%`}
              </DataTableCell>
              <DataTableCell>{card.transaction_count}</DataTableCell>
            </DataTableRow>
          ))}
        </DataTableBody>
      </DataTable>
    </div>
  );
}
