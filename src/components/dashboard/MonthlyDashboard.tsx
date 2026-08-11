import { useMemo } from "react";

import { DashboardKpiCard } from "@/components/dashboard/DashboardKpiCard";
import { CardSpendingChart } from "@/components/dashboard/CardSpendingChart";
import { CategoryDonutChart } from "@/components/dashboard/CategoryDonutChart";
import { TransactionDetailList } from "@/components/dashboard/TransactionDetailList";
import { AlertBadge, Card, CardDescription, CardTitle } from "@/components/ui/card";
import {
  DataTable,
  DataTableBody,
  DataTableCell,
  DataTableEmpty,
  DataTableHead,
  DataTableHeader,
  DataTableHeadRow,
  DataTableRow,
} from "@/components/ui/data-table";
import { cn, formatCurrency } from "@/lib/utils";
import type {
  LimitProgress,
  MonthlyDashboard,
  PaymentChecklistStatus,
  TransactionDetail,
} from "@/types/dashboard";

interface MonthlyDashboardViewProps {
  data: MonthlyDashboard;
  onChecklistChange: (next: PaymentChecklistStatus) => void;
}

const EMPTY_CHECKLIST: PaymentChecklistStatus = {
  paid_card_ids: [],
  paid_transaction_ids: [],
};

const KPI_COLORS = {
  income: "#2563eb",
  family: "#7c3aed",
  personal: "#db2777",
  total: "#ea580c",
  paid: "#059669",
  pending: "#d97706",
  count: "#0284c7",
  progress: "#4f46e5",
} as const;

function computePaymentProgress(
  transactions: TransactionDetail[],
  checklist: PaymentChecklistStatus,
) {
  const paidCards = new Set(checklist.paid_card_ids);
  const paidTransactions = new Set(checklist.paid_transaction_ids);

  const planned = transactions.filter((tx) => tx.is_planned);
  const payable = transactions.filter((tx) => !tx.is_planned);

  let paidCount = 0;
  let paidAmount = 0;
  let pendingCount = 0;
  let pendingAmount = 0;

  for (const tx of payable) {
    const isPaid = tx.paid_from_family_pool
      ? paidTransactions.has(tx.id)
      : paidCards.has(tx.card_id);

    if (isPaid) {
      paidCount += 1;
      paidAmount += tx.installment_amount;
    } else {
      pendingCount += 1;
      pendingAmount += tx.installment_amount;
    }
  }

  const plannedAmount = planned.reduce((acc, tx) => acc + tx.installment_amount, 0);
  const payableAmount = paidAmount + pendingAmount;
  const progressPercent =
    payable.length === 0 ? 100 : (paidCount / payable.length) * 100;

  return {
    paidCount,
    paidAmount,
    pendingCount,
    pendingAmount,
    plannedCount: planned.length,
    plannedAmount,
    payableCount: payable.length,
    payableAmount,
    progressPercent,
  };
}

function LimitBar({ item }: { item: LimitProgress }) {
  const label = item.category ?? "Limite global";
  const barColor =
    item.alert_level === "exceeded"
      ? "bg-destructive"
      : item.alert_level === "warning"
        ? "bg-warning"
        : "bg-primary";

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-4">
        <div>
          <p className="font-medium">{label}</p>
          <p className="text-sm text-muted-foreground">
            {formatCurrency(item.spent)} de {formatCurrency(item.limit_value)}
          </p>
        </div>
        <AlertBadge variant={item.alert_level} />
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-muted">
        <div
          className={cn("h-full rounded-full transition-all", barColor)}
          style={{ width: `${Math.min(item.percentage, 100)}%` }}
        />
      </div>
    </div>
  );
}

export function MonthlyDashboardView({ data, onChecklistChange }: MonthlyDashboardViewProps) {
  const cashDifference = data.total_contributions - data.total_spent;
  const paymentChecklist = data.payment_checklist ?? EMPTY_CHECKLIST;

  const paymentProgress = useMemo(
    () => computePaymentProgress(data.transaction_details ?? [], paymentChecklist),
    [data.transaction_details, paymentChecklist],
  );

  return (
    <div className="min-w-0 max-w-full space-y-4 overflow-x-hidden">
      <section className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
        <DashboardKpiCard
          label="Renda familiar"
          value={data.total_contributions}
          hint="Contribuições do mês"
          accentColor={KPI_COLORS.income}
        />
        <DashboardKpiCard
          label="Gasto via Família"
          value={data.family_pool_spent}
          hint="Caixa coletivo"
          accentColor={KPI_COLORS.family}
        />
        <DashboardKpiCard
          label="Cartão pessoal"
          value={data.personal_card_spent}
          hint="Além da contribuição"
          accentColor={KPI_COLORS.personal}
        />
        <DashboardKpiCard
          label="Gastos totais"
          value={data.total_spent}
          hint="Todos os lançamentos"
          accentColor={KPI_COLORS.total}
        />
      </section>

      <section className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
        <DashboardKpiCard
          label="Já pago"
          value={paymentProgress.paidAmount}
          hint={`${paymentProgress.paidCount} de ${paymentProgress.payableCount} itens`}
          accentColor={KPI_COLORS.paid}
        />
        <DashboardKpiCard
          label="Falta pagar"
          value={paymentProgress.pendingAmount}
          hint={
            paymentProgress.pendingCount === 0
              ? "Nada pendente"
              : `${paymentProgress.pendingCount} item${paymentProgress.pendingCount === 1 ? "" : "s"} em aberto`
          }
          accentColor={KPI_COLORS.pending}
        />
        <DashboardKpiCard
          label="Itens pagos"
          value={paymentProgress.paidCount}
          format="integer"
          displayValue={`${paymentProgress.paidCount}/${paymentProgress.payableCount}`}
          hint="Checklist do mês"
          accentColor={KPI_COLORS.count}
        />
        <DashboardKpiCard
          label="Progresso dos pagamentos"
          value={paymentProgress.progressPercent}
          format="percent"
          hint={
            paymentProgress.plannedCount > 0
              ? `${paymentProgress.plannedCount} previsto${paymentProgress.plannedCount === 1 ? "" : "s"} fora do checklist`
              : "Percentual do checklist concluído"
          }
          accentColor={KPI_COLORS.progress}
        />
      </section>

      <Card className="border border-primary/20 p-3">
        <div className="grid gap-3 md:grid-cols-2">
          <div>
            <p className="text-[11px] leading-tight text-muted-foreground">Resto da renda familiar</p>
            <p
              className={cn(
                "mt-0.5 text-lg font-bold leading-tight tracking-tight",
                data.family_pool_balance >= 0 ? "text-primary" : "text-destructive",
              )}
            >
              {formatCurrency(data.family_pool_balance)}
            </p>
            <p className="mt-0.5 text-[10px] leading-tight text-muted-foreground">
              Renda − Gasto via Família
            </p>
          </div>

          <div className="md:border-l md:border-border/70 md:pl-3">
            <p className="text-[11px] leading-tight text-muted-foreground">Diferença caixa vs gastos</p>
            <p
              className={cn(
                "mt-0.5 text-lg font-bold leading-tight tracking-tight",
                cashDifference >= 0 ? "text-emerald-600" : "text-destructive",
              )}
            >
              {formatCurrency(cashDifference)}
            </p>
            <p
              className={cn(
                "mt-0.5 text-[10px] leading-tight",
                cashDifference >= 0 ? "text-muted-foreground" : "text-destructive/80",
              )}
            >
              {cashDifference >= 0 ? "Mês dentro da renda" : "Gastos acima da renda"}
            </p>
          </div>
        </div>
      </Card>

      <section className="grid min-w-0 gap-4 lg:grid-cols-2">
        <Card className="min-w-0 overflow-hidden">
          <CardTitle>Gastos por categoria</CardTitle>
          <CardDescription>Distribuição percentual no mês</CardDescription>
          <div className="mt-2">
            <CategoryDonutChart
              categories={data.spending_by_category}
              totalSpent={data.total_spent}
            />
          </div>
        </Card>

        <Card className="min-w-0 overflow-hidden">
          <CardTitle>Gastos por cartão</CardTitle>
          <CardDescription>Total passado em cada cartão</CardDescription>
          <div className="mt-2">
            <CardSpendingChart cards={data.spending_by_card} />
          </div>
        </Card>
      </section>

      <section>
        <Card>
          <CardTitle>Limites de atenção</CardTitle>
          <CardDescription>Alertas em 80% (amarelo) e acima de 100% (vermelho)</CardDescription>
          <div className="mt-4 space-y-4">
            {data.limit_progress.map((item) => (
              <LimitBar key={item.category ?? "global"} item={item} />
            ))}
            {data.limit_progress.length === 0 && (
              <p className="text-sm text-muted-foreground">
                Cadastre limites na aba <strong>Limites</strong>.
              </p>
            )}
          </div>
        </Card>
      </section>

      <section className="grid gap-4 xl:grid-cols-2">
        <Card>
          <CardTitle>Balanço por membro</CardTitle>
          <CardDescription>
            Contribuição, quanto adiantou no cartão pessoal pelos outros e a parte individual em
            cartões pessoais
          </CardDescription>
          <div className="mt-3">
            <DataTable>
              <DataTableHeader>
                <DataTableHeadRow>
                  <DataTableHead>Membro</DataTableHead>
                  <DataTableHead>Contribuição</DataTableHead>
                  <DataTableHead>Adiantou</DataTableHead>
                  <DataTableHead>Gastos</DataTableHead>
                </DataTableHeadRow>
              </DataTableHeader>
              <DataTableBody>
                {data.member_balances.map((member) => (
                  <DataTableRow key={member.user_id}>
                    <DataTableCell className="font-medium">{member.user_name}</DataTableCell>
                    <DataTableCell className="whitespace-nowrap">
                      {formatCurrency(member.actual_contribution)}
                    </DataTableCell>
                    <DataTableCell className="whitespace-nowrap">
                      {formatCurrency(member.card_spent_for_others)}
                    </DataTableCell>
                    <DataTableCell className="whitespace-nowrap">
                      {formatCurrency(member.individual_expenses)}
                    </DataTableCell>
                  </DataTableRow>
                ))}
                {data.member_balances.length === 0 && (
                  <DataTableEmpty colSpan={4}>Cadastre membros na aba Membros.</DataTableEmpty>
                )}
              </DataTableBody>
            </DataTable>
          </div>
        </Card>

        <Card>
          <CardTitle>Quem deve quem</CardTitle>
          <CardDescription>
            Dívidas de cartão pessoal — quem consumiu no cartão de outro deve reembolsá-lo
          </CardDescription>
          <ul className="mt-4 space-y-3">
            {data.transfer_suggestions.map((transfer) => (
              <li
                key={`${transfer.from_user_id}-${transfer.to_user_id}-${transfer.amount}`}
                className="rounded-xl border border-border/70 bg-muted/30 px-4 py-3 text-sm"
              >
                <span className="font-medium">{transfer.from_user_name}</span> deve pagar{" "}
                <span className="font-semibold text-primary">
                  {formatCurrency(transfer.amount)}
                </span>{" "}
                para <span className="font-medium">{transfer.to_user_name}</span>
              </li>
            ))}
            {data.transfer_suggestions.length === 0 && (
              <li className="text-sm text-muted-foreground">Nenhuma transferência necessária.</li>
            )}
          </ul>
        </Card>
      </section>

      <TransactionDetailList
        monthYear={data.month_year}
        transactions={data.transaction_details ?? []}
        paymentChecklist={paymentChecklist}
        onChecklistChange={onChecklistChange}
      />
    </div>
  );
}
