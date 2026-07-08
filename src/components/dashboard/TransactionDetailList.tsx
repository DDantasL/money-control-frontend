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
import { formatCurrency } from "@/lib/utils";
import type { TransactionDetail } from "@/types/dashboard";

interface TransactionDetailListProps {
  transactions: TransactionDetail[];
}

function formatDate(value: string): string {
  const [year, month, day] = value.split("-");
  return `${day}/${month}/${year}`;
}

export function TransactionDetailList({ transactions }: TransactionDetailListProps) {
  const [cardFilter, setCardFilter] = useState<string>("all");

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

  return (
    <Card>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <CardTitle>Lançamentos detalhados</CardTitle>
          <CardDescription>
            Todas as transações do mês com cartão, parcela e divisão entre membros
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
        <div className="mt-4 space-y-4">
          {groupedByCard.map(([cardLabel, items]) => {
            const cardTotal = items.reduce((acc, tx) => acc + tx.installment_amount, 0);
            const isFamilyCaixaGroup =
              items[0]?.paid_by_user_name === "Família" && items[0]?.card_name === "Caixa";

            return (
              <div key={cardLabel}>
                <h4 className="mb-2 text-xs font-semibold text-primary sm:text-sm">{cardLabel}</h4>
                <DataTable minWidth="min-w-[52rem]">
                  <DataTableHeader>
                    <DataTableHeadRow>
                      <DataTableHead className="w-[6rem]">Data</DataTableHead>
                      <DataTableHead className="w-[16rem]">Descrição</DataTableHead>
                      <DataTableHead className="w-[9rem]">Categoria</DataTableHead>
                      <DataTableHead className="w-[7rem] text-center">Parcela</DataTableHead>
                      <DataTableHead className="w-[7rem] text-right">Valor mês</DataTableHead>
                      <DataTableHead className="w-[16rem]">Quem deve</DataTableHead>
                    </DataTableHeadRow>
                  </DataTableHeader>
                  <DataTableBody>
                    {items.map((tx) => (
                      <DataTableRow key={tx.id}>
                        <DataTableCell className="w-[6rem] whitespace-nowrap">
                          {formatDate(tx.transaction_date)}
                        </DataTableCell>
                        <DataTableCell className="w-[16rem] font-medium">
                          {tx.description}
                          {tx.paid_from_family_pool && !isFamilyCaixaGroup && (
                            <span className="ml-2 rounded bg-primary/10 px-1.5 py-0.5 text-[10px] font-medium text-primary">
                              Caixa família
                            </span>
                          )}
                        </DataTableCell>
                        <DataTableCell className="w-[9rem]">{tx.category}</DataTableCell>
                        <DataTableCell className="w-[7rem] whitespace-nowrap text-center">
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
                          ) : tx.splits.length === 1 && tx.splits[0].user_name === "Família" ? (
                            <span className="font-medium text-muted-foreground">
                              Família
                            </span>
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
                    ))}
                  </DataTableBody>
                  <DataTableFoot>
                    <DataTableFootRow>
                      <DataTableCell colSpan={4}>Total do cartão</DataTableCell>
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
