import { useMemo, useState } from "react";

import { Card, CardDescription, CardTitle } from "@/components/ui/card";
import {
  DataTable,
  DataTableBody,
  DataTableCell,
  DataTableFoot,
  DataTableFootRow,
  DataTableHead,
  DataTableHeader,
  DataTableHeadRow,
  DataTableRow,
} from "@/components/ui/data-table";
import { Select } from "@/components/ui/select";
import { CATEGORIES } from "@/constants/categories";
import { api } from "@/lib/api";
import { cn, formatCurrency } from "@/lib/utils";
import type { PaymentChecklistStatus, TransactionDetail } from "@/types/dashboard";

interface TransactionDetailListProps {
  monthYear: string;
  transactions: TransactionDetail[];
  paymentChecklist: PaymentChecklistStatus;
  onChecklistChange: (next: PaymentChecklistStatus) => void;
}

const CATEGORY_PILL_STYLES: Record<string, string> = {
  Mercado: "bg-emerald-50 text-emerald-800",
  Moradia: "bg-slate-100 text-slate-700",
  Streaming: "bg-violet-50 text-violet-800",
  Lazer: "bg-amber-50 text-amber-800",
  Roupa: "bg-pink-50 text-pink-800",
  Transporte: "bg-sky-50 text-sky-800",
  Saúde: "bg-blue-50 text-blue-800",
  Educação: "bg-indigo-50 text-indigo-800",
  Chewie: "bg-purple-50 text-purple-800",
  "Taxas e Impostos": "bg-orange-50 text-orange-800",
  Telefone: "bg-cyan-50 text-cyan-800",
  Anuidade: "bg-rose-50 text-rose-800",
  Outros: "bg-muted text-muted-foreground",
};

const FALLBACK_PILL_STYLES = [
  "bg-blue-50 text-blue-800",
  "bg-violet-50 text-violet-800",
  "bg-pink-50 text-pink-800",
  "bg-amber-50 text-amber-800",
  "bg-emerald-50 text-emerald-800",
  "bg-sky-50 text-sky-800",
];

function formatDate(value: string): string {
  const [year, month, day] = value.split("-");
  return `${day}/${month}/${year}`;
}

function categoryPillClass(category: string): string {
  if (CATEGORY_PILL_STYLES[category]) return CATEGORY_PILL_STYLES[category];
  const knownIndex = (CATEGORIES as readonly string[]).indexOf(category);
  const hash =
    knownIndex >= 0
      ? knownIndex
      : Array.from(category).reduce((acc, char) => acc + char.charCodeAt(0), 0);
  return FALLBACK_PILL_STYLES[hash % FALLBACK_PILL_STYLES.length];
}

function CategoryPill({ category }: { category: string }) {
  return (
    <span
      className={cn(
        "inline-flex max-w-full truncate rounded-full px-2.5 py-0.5 text-[11px] font-medium",
        categoryPillClass(category),
      )}
    >
      {category}
    </span>
  );
}

function ChecklistCheckbox({
  checked,
  disabled,
  label,
  checkedLabel,
  onChange,
}: {
  checked: boolean;
  disabled?: boolean;
  label: string;
  checkedLabel?: string;
  onChange: (checked: boolean) => void;
}) {
  const text = checked ? (checkedLabel ?? label) : label;
  return (
    <label
      className={cn(
        "inline-flex cursor-pointer items-center gap-2 select-none",
        disabled && "pointer-events-none opacity-60",
      )}
    >
      <input
        type="checkbox"
        className="size-4 shrink-0 cursor-pointer rounded border-border accent-primary"
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
        aria-label={text}
      />
      <span
        className={cn(
          "text-xs font-medium",
          checked ? "text-emerald-700" : "text-primary",
        )}
      >
        {text}
      </span>
    </label>
  );
}

export function TransactionDetailList({
  monthYear,
  transactions,
  paymentChecklist,
  onChecklistChange,
}: TransactionDetailListProps) {
  const [cardFilter, setCardFilter] = useState<string>("all");
  const [pendingKeys, setPendingKeys] = useState<Set<string>>(new Set());

  const paidCards = useMemo(
    () => new Set(paymentChecklist.paid_card_ids),
    [paymentChecklist.paid_card_ids],
  );
  const paidTransactions = useMemo(
    () => new Set(paymentChecklist.paid_transaction_ids),
    [paymentChecklist.paid_transaction_ids],
  );

  const cardOptions = useMemo(() => {
    const map = new Map<number, string>();
    for (const tx of transactions) {
      map.set(tx.card_id, `${tx.paid_by_user_name} — ${tx.card_name}`);
    }
    return Array.from(map.entries()).map(([id, label]) => ({ id, label }));
  }, [transactions]);

  const filtered = useMemo(() => {
    if (cardFilter === "all") return transactions;
    return transactions.filter((tx) => tx.card_id === Number.parseInt(cardFilter, 10));
  }, [transactions, cardFilter]);

  const groupedByCard = useMemo(() => {
    const groups = new Map<string, TransactionDetail[]>();
    for (const tx of filtered) {
      const key = `${tx.paid_by_user_name} — ${tx.card_name}`;
      const list = groups.get(key) ?? [];
      list.push(tx);
      groups.set(key, list);
    }
    return Array.from(groups.entries());
  }, [filtered]);

  async function toggleCardPaid(cardId: number, checked: boolean) {
    const key = `card:${cardId}`;
    setPendingKeys((prev) => new Set(prev).add(key));
    const previous = paymentChecklist;
    onChecklistChange({
      ...paymentChecklist,
      paid_card_ids: checked
        ? [...new Set([...paymentChecklist.paid_card_ids, cardId])]
        : paymentChecklist.paid_card_ids.filter((id) => id !== cardId),
    });
    try {
      await api.upsertPaymentChecklist({
        month_year: monthYear,
        card_id: cardId,
        checked,
      });
    } catch {
      onChecklistChange(previous);
    } finally {
      setPendingKeys((prev) => {
        const next = new Set(prev);
        next.delete(key);
        return next;
      });
    }
  }

  async function toggleTransactionPaid(transactionId: number, checked: boolean) {
    const key = `tx:${transactionId}`;
    setPendingKeys((prev) => new Set(prev).add(key));
    const previous = paymentChecklist;
    onChecklistChange({
      ...paymentChecklist,
      paid_transaction_ids: checked
        ? [...new Set([...paymentChecklist.paid_transaction_ids, transactionId])]
        : paymentChecklist.paid_transaction_ids.filter((id) => id !== transactionId),
    });
    try {
      await api.upsertPaymentChecklist({
        month_year: monthYear,
        transaction_id: transactionId,
        checked,
      });
    } catch {
      onChecklistChange(previous);
    } finally {
      setPendingKeys((prev) => {
        const next = new Set(prev);
        next.delete(key);
        return next;
      });
    }
  }

  return (
    <Card>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <CardTitle>Lançamentos detalhados</CardTitle>
          <CardDescription>
            Marque a fatura do cartão como paga. Em Família — Caixa, marque cada item.
            Gastos previstos aparecem sem checkbox.
          </CardDescription>
        </div>
        <div className="w-full sm:w-72">
          <Select value={cardFilter} onChange={(e) => setCardFilter(e.target.value)}>
            <option value="all">Todos os cartões</option>
            {cardOptions.map((card) => (
              <option key={card.id} value={card.id}>
                {card.label}
              </option>
            ))}
          </Select>
        </div>
      </div>

      {filtered.length === 0 ? (
        <p className="mt-4 text-sm text-muted-foreground">Nenhum lançamento neste mês.</p>
      ) : (
        <div className="mt-4 space-y-6">
          {groupedByCard.map(([cardLabel, items]) => {
            const cardTotal = items.reduce((acc, tx) => acc + tx.installment_amount, 0);
            const cardId = items[0]?.card_id;
            const isFamilyCaixaGroup = Boolean(items[0]?.paid_from_family_pool);
            const payableItems = items.filter((tx) => !tx.is_planned);
            const cardPaid = cardId != null && paidCards.has(cardId);
            const paidItemCount = isFamilyCaixaGroup
              ? payableItems.filter((tx) => paidTransactions.has(tx.id)).length
              : cardPaid
                ? payableItems.length
                : 0;

            return (
              <div key={cardLabel} className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="text-sm font-semibold text-primary">{cardLabel}</h4>
                  <div className="flex flex-wrap items-center gap-3">
                    {!isFamilyCaixaGroup && cardId != null && payableItems.length > 0 && (
                      <ChecklistCheckbox
                        checked={cardPaid}
                        disabled={pendingKeys.has(`card:${cardId}`)}
                        label="Marcar fatura paga"
                        checkedLabel="Fatura paga"
                        onChange={(checked) => void toggleCardPaid(cardId, checked)}
                      />
                    )}
                    {payableItems.length > 0 && (
                      <span className="text-xs text-muted-foreground">
                        {paidItemCount}/{payableItems.length} pagos
                      </span>
                    )}
                  </div>
                </div>

                <DataTable minWidth={isFamilyCaixaGroup ? "min-w-[56rem]" : "min-w-[52rem]"}>
                  <DataTableHeader>
                    <DataTableHeadRow>
                      {isFamilyCaixaGroup && (
                        <DataTableHead className="w-[6.5rem]">Pago</DataTableHead>
                      )}
                      <DataTableHead className="w-[6rem]">Data</DataTableHead>
                      <DataTableHead className="w-[16rem]">Descrição</DataTableHead>
                      <DataTableHead className="w-[9rem]">Categoria</DataTableHead>
                      <DataTableHead className="w-[7rem] text-center">Parcela</DataTableHead>
                      <DataTableHead className="w-[7rem] text-right">Valor mês</DataTableHead>
                      <DataTableHead className="w-[16rem]">Quem deve</DataTableHead>
                    </DataTableHeadRow>
                  </DataTableHeader>
                  <DataTableBody>
                    {items.map((tx) => {
                      const itemPaid = tx.is_planned
                        ? false
                        : isFamilyCaixaGroup
                          ? paidTransactions.has(tx.id)
                          : cardPaid;
                      return (
                        <DataTableRow
                          key={tx.id}
                          className={cn(
                            itemPaid && "bg-emerald-50/50",
                            tx.is_planned && "bg-amber-50/40",
                          )}
                        >
                          {isFamilyCaixaGroup && (
                            <DataTableCell className="w-[6.5rem]">
                              {tx.is_planned ? (
                                <span className="text-xs font-medium text-amber-800">
                                  Previsto
                                </span>
                              ) : (
                                <ChecklistCheckbox
                                  checked={itemPaid}
                                  disabled={pendingKeys.has(`tx:${tx.id}`)}
                                  label="Pagar"
                                  checkedLabel="Pago"
                                  onChange={(checked) =>
                                    void toggleTransactionPaid(tx.id, checked)
                                  }
                                />
                              )}
                            </DataTableCell>
                          )}
                          <DataTableCell className="w-[6rem] whitespace-nowrap text-muted-foreground">
                            {formatDate(tx.transaction_date)}
                          </DataTableCell>
                          <DataTableCell className="w-[16rem] font-medium">
                            {tx.description}
                            {tx.is_planned && (
                              <span className="ml-2 rounded bg-amber-100 px-1.5 py-0.5 text-[11px] font-medium text-amber-800">
                                Previsto
                              </span>
                            )}
                          </DataTableCell>
                          <DataTableCell className="w-[9rem]">
                            <CategoryPill category={tx.category} />
                          </DataTableCell>
                          <DataTableCell className="w-[7rem] whitespace-nowrap text-center text-muted-foreground">
                            {tx.total_installments > 1
                              ? `${tx.current_installment}/${tx.total_installments}`
                              : "À vista"}
                          </DataTableCell>
                          <DataTableCell className="w-[7rem] whitespace-nowrap text-right font-semibold">
                            {formatCurrency(tx.installment_amount)}
                          </DataTableCell>
                          <DataTableCell className="w-[16rem]">
                            {tx.paid_from_family_pool ? (
                              <span className="text-muted-foreground">Família</span>
                            ) : tx.splits.length === 1 &&
                              tx.splits[0].user_name === "Família" ? (
                              <span className="text-muted-foreground">Família</span>
                            ) : (
                              <ul className="space-y-1">
                                {tx.splits.map((split) => (
                                  <li key={`${tx.id}-${split.user_id}`}>
                                    <span className="font-medium">
                                      {split.user_name === "Família"
                                        ? "Família"
                                        : split.user_name}
                                    </span>
                                    : {formatCurrency(split.split_value)}
                                  </li>
                                ))}
                              </ul>
                            )}
                          </DataTableCell>
                        </DataTableRow>
                      );
                    })}
                  </DataTableBody>
                  <DataTableFoot>
                    <DataTableFootRow>
                      <DataTableCell colSpan={isFamilyCaixaGroup ? 5 : 4}>
                        Total do cartão
                      </DataTableCell>
                      <DataTableCell className="w-[7rem] whitespace-nowrap text-right font-semibold text-primary">
                        {formatCurrency(cardTotal)}
                      </DataTableCell>
                      <DataTableCell />
                    </DataTableFootRow>
                  </DataTableFoot>
                </DataTable>
              </div>
            );
          })}
        </div>
      )}
    </Card>
  );
}
