import { FormEvent, useEffect, useMemo, useState } from "react";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardDescription, CardTitle } from "@/components/ui/card";
import { ChoiceDialog } from "@/components/ui/choice-dialog";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { CATEGORIES } from "@/constants/categories";
import { useCards } from "@/context/CardsContext";
import { useMonthYear } from "@/context/MonthContext";
import { useUsers } from "@/context/UsersContext";
import { api } from "@/lib/api";
import {
  formatFamilyCardLabel,
  getFamilyCards,
  getMembers,
  getPersonalCards,
  isFamilyCard,
  isFamilyCardId,
  getFamilyUser,
  getConsumerLabel,
} from "@/lib/family";
import { splitEvenly } from "@/lib/splits";
import { formatCardWithOwner, formatCurrency } from "@/lib/utils";
import type { Transaction, TransactionDetail } from "@/types/api";

type RecurringDeleteScope = "single" | "future" | "all";
type RecurringEditScope = "single" | "future";

interface TransactionEditPayload {
  description: string;
  total_value: string;
  category: string;
  transaction_date: string;
  card_id: number;
  is_planned: boolean;
  splits: { user_id: number; split_value: string }[];
}

function reconstructFullSplits(detail: TransactionDetail) {
  const total = Number(detail.total_value);
  const fullSplits = detail.splits.map((split) => ({
    user_id: split.user_id,
    split_value: Number(split.split_value) * detail.total_installments,
  }));

  const sum = fullSplits.reduce((acc, split) => acc + split.split_value, 0);
  if (fullSplits.length > 0 && Math.abs(sum - total) > 0.01) {
    fullSplits[0].split_value += total - sum;
  }

  return fullSplits.map((split) => ({
    user_id: split.user_id,
    split_value: split.split_value.toFixed(2),
  }));
}

export function TransactionsPage() {
  const { monthYear } = useMonthYear();
  const { users, loading: usersLoading } = useUsers();
  const { cards, loading: cardsLoading } = useCards();

  const [description, setDescription] = useState("");
  const [totalValue, setTotalValue] = useState("");
  const [category, setCategory] = useState<string>(CATEGORIES[0]);
  const [transactionDate, setTransactionDate] = useState(
    () => `${monthYear}-${String(new Date().getDate()).padStart(2, "0")}`,
  );
  const [installments, setInstallments] = useState("1");
  const [cardId, setCardId] = useState("");
  const [splitEqually, setSplitEqually] = useState(true);
  const [selectedUserIds, setSelectedUserIds] = useState<number[]>([]);
  const [customSplits, setCustomSplits] = useState<Record<number, string>>({});
  const [isRecurringMonthly, setIsRecurringMonthly] = useState(false);
  const [isPlanned, setIsPlanned] = useState(false);

  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [listLoading, setListLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [loadingEdit, setLoadingEdit] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editingRecurringPaymentId, setEditingRecurringPaymentId] = useState<number | null>(null);
  const [editingInstallments, setEditingInstallments] = useState(1);
  const [editingCurrentInstallment, setEditingCurrentInstallment] = useState(1);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [recurringDeleteTarget, setRecurringDeleteTarget] = useState<Transaction | null>(null);
  const [recurringEditPayload, setRecurringEditPayload] = useState<TransactionEditPayload | null>(
    null,
  );
  const [deleteConfirmTarget, setDeleteConfirmTarget] = useState<Transaction | null>(null);
  const [installmentDeleteTarget, setInstallmentDeleteTarget] = useState<Transaction | null>(null);
  const [installmentEditPayload, setInstallmentEditPayload] = useState<TransactionEditPayload | null>(
    null,
  );
  const [message, setMessage] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [listSearch, setListSearch] = useState("");
  const [listCategory, setListCategory] = useState("all");
  const [listCardId, setListCardId] = useState("all");
  const [listType, setListType] = useState<"all" | "fixed" | "regular">("all");

  const members = useMemo(() => getMembers(users), [users]);
  const familyUser = useMemo(() => getFamilyUser(users), [users]);
  const familyCards = useMemo(() => getFamilyCards(cards, users), [cards, users]);
  const personalCards = useMemo(() => getPersonalCards(cards, users), [cards, users]);
  const isFamilyPayer = useMemo(
    () => isFamilyCardId(cardId, cards, users),
    [cardId, cards, users],
  );

  const userNameById = useMemo(
    () => Object.fromEntries(users.map((user) => [user.id, user.name])),
    [users],
  );

  const cardLabelById = useMemo(() => {
    const labels: Record<number, string> = {};
    for (const card of cards) {
      labels[card.id] = isFamilyCard(card, users)
        ? formatFamilyCardLabel(card)
        : formatCardWithOwner(card, userNameById[card.user_id] ?? "—");
    }
    return labels;
  }, [cards, users, userNameById]);

  const listCardOptions = useMemo(() => {
    const ids = [...new Set(transactions.map((tx) => tx.card_id))];
    return ids
      .map((id) => ({ id, label: cardLabelById[id] ?? `Cartão #${id}` }))
      .sort((a, b) => a.label.localeCompare(b.label, "pt-BR"));
  }, [transactions, cardLabelById]);

  const filteredTransactions = useMemo(() => {
    const query = listSearch.trim().toLowerCase();
    return transactions.filter((tx) => {
      if (listCategory !== "all" && tx.category !== listCategory) return false;
      if (listCardId !== "all" && tx.card_id !== Number.parseInt(listCardId, 10)) return false;
      if (listType === "fixed" && !tx.recurring_payment_id) return false;
      if (listType === "regular" && tx.recurring_payment_id) return false;
      if (!query) return true;
      const cardLabel = cardLabelById[tx.card_id] ?? "";
      const haystack = [tx.description, tx.category, tx.transaction_date, cardLabel]
        .join(" ")
        .toLowerCase();
      return haystack.includes(query);
    });
  }, [transactions, listSearch, listCategory, listCardId, listType, cardLabelById]);

  const filteredTotal = useMemo(
    () =>
      filteredTransactions.reduce(
        (acc, tx) => acc + Number(tx.total_value) / tx.total_installments,
        0,
      ),
    [filteredTransactions],
  );

  useEffect(() => {
    if (members.length > 0 && selectedUserIds.length === 0 && !editingId) {
      setSelectedUserIds(members.map((user) => user.id));
    }
    if (!cardId && cards.length > 0 && !editingId) {
      const defaultCard = familyCards[0] ?? personalCards[0];
      if (defaultCard) {
        setCardId(String(defaultCard.id));
      }
    }
  }, [members, cards, familyCards, personalCards, selectedUserIds.length, cardId, editingId]);

  async function loadTransactions() {
    setListLoading(true);
    try {
      setTransactions(await api.getTransactions(monthYear));
    } catch {
      setTransactions([]);
    } finally {
      setListLoading(false);
    }
  }

  useEffect(() => {
    void loadTransactions();
  }, [monthYear]);

  const familyOwes = useMemo(
    () => (familyUser ? selectedUserIds.includes(familyUser.id) : false),
    [familyUser, selectedUserIds],
  );

  const splitsPreview = useMemo(() => {
    const total = Number.parseFloat(totalValue);
    if (!Number.isFinite(total) || total <= 0) return [];

    if (familyOwes && familyUser) {
      return [{ user_id: familyUser.id, split_value: total.toFixed(2) }];
    }

    if (splitEqually) {
      const ids = selectedUserIds.length > 0 ? selectedUserIds : members.map((u) => u.id);
      return splitEvenly(total, ids);
    }

    return selectedUserIds
      .map((userId) => ({
        user_id: userId,
        split_value: (customSplits[userId] ?? "0").replace(",", "."),
      }))
      .filter((split) => Number.parseFloat(split.split_value) > 0);
  }, [totalValue, familyOwes, familyUser, splitEqually, selectedUserIds, customSplits, members]);

  const splitsSum = splitsPreview.reduce(
    (acc, split) => acc + Number.parseFloat(split.split_value),
    0,
  );

  function resetForm() {
    setEditingId(null);
    setEditingRecurringPaymentId(null);
    setEditingInstallments(1);
    setEditingCurrentInstallment(1);
    setDescription("");
    setTotalValue("");
    setCategory(CATEGORIES[0]);
    setTransactionDate(`${monthYear}-${String(new Date().getDate()).padStart(2, "0")}`);
    setInstallments("1");
    setSplitEqually(true);
    setSelectedUserIds(members.map((user) => user.id));
    setCustomSplits({});
    setIsRecurringMonthly(false);
    setIsPlanned(false);
    if (familyCards[0] ?? personalCards[0]) {
      setCardId(String((familyCards[0] ?? personalCards[0]).id));
    }
  }

  function toggleUser(userId: number) {
    setSelectedUserIds((current) => {
      const withoutFamily = familyUser
        ? current.filter((id) => id !== familyUser.id)
        : current;
      return withoutFamily.includes(userId)
        ? withoutFamily.filter((id) => id !== userId)
        : [...withoutFamily, userId];
    });
  }

  function toggleFamilyOwes() {
    if (!familyUser) return;
    setSelectedUserIds((current) =>
      current.includes(familyUser.id) ? [] : [familyUser.id],
    );
    setSplitEqually(true);
  }

  async function startEdit(tx: Transaction) {
    setLoadingEdit(true);
    setFormError(null);
    setMessage(null);

    try {
      const detail = await api.getTransaction(tx.id);
      const fullSplits = reconstructFullSplits(detail);
      const splitUserIds = fullSplits.map((split) => split.user_id);
      const splitValues = fullSplits.map((split) => Number.parseFloat(split.split_value));
      const isEqual =
        splitValues.length > 1 &&
        splitValues.every((value) => Math.abs(value - splitValues[0]) < 0.02);

      setEditingId(tx.id);
      setEditingRecurringPaymentId(detail.recurring_payment_id ?? null);
      setEditingInstallments(detail.total_installments);
      setEditingCurrentInstallment(detail.current_installment);
      setDescription(detail.description);
      setTotalValue(String(detail.total_value));
      setCategory(detail.category);
      setTransactionDate(detail.transaction_date);
      setInstallments(String(detail.total_installments));
      setCardId(String(detail.card_id));
      setIsPlanned(Boolean(detail.is_planned));
      setSplitEqually(isEqual || fullSplits.length <= 1);
      setSelectedUserIds(splitUserIds);
      setCustomSplits(
        Object.fromEntries(
          fullSplits.map((split) => [split.user_id, String(split.split_value)]),
        ),
      );
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Erro ao carregar transação");
    } finally {
      setLoadingEdit(false);
    }
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setSubmitting(true);
    setFormError(null);
    setMessage(null);

    const total = Number.parseFloat(totalValue.replace(",", "."));
    if (!Number.isFinite(total) || total <= 0) {
      setFormError("Informe um valor total válido.");
      setSubmitting(false);
      return;
    }

    if (!cardId) {
      setFormError("Selecione o cartão utilizado na compra.");
      setSubmitting(false);
      return;
    }

    if (!isFamilyPayer && splitsPreview.length === 0) {
      setFormError("Selecione quem consumiu: um membro ou a Família.");
      setSubmitting(false);
      return;
    }

    if (!isFamilyPayer && Math.abs(splitsSum - total) > 0.01) {
      setFormError(`A soma dos splits (${splitsSum.toFixed(2)}) deve ser igual ao total (${total.toFixed(2)}).`);
      setSubmitting(false);
      return;
    }

    const familyUser = getFamilyUser(users);
    const resolvedSplits =
      isFamilyPayer && familyUser
        ? [{ user_id: familyUser.id, split_value: total.toFixed(2) }]
        : splitsPreview;

    const payload = {
      description: description.trim(),
      total_value: total.toFixed(2),
      category,
      transaction_date: transactionDate,
      card_id: Number.parseInt(cardId, 10),
      is_planned: isPlanned,
      splits: resolvedSplits,
    };

    try {
      if (editingId) {
        if (editingRecurringPaymentId) {
          setRecurringEditPayload(payload);
          setSubmitting(false);
          return;
        }

        let allInstallments = false;
        if (editingInstallments > 1) {
          setInstallmentEditPayload(payload);
          setSubmitting(false);
          return;
        }

        await api.updateTransaction(editingId, payload, { allInstallments });
        setMessage("Transação atualizada com sucesso.");
        resetForm();
      } else if (isRecurringMonthly) {
        await api.createRecurringPayment(
          {
            description: payload.description,
            total_value: payload.total_value,
            category: payload.category,
            card_id: payload.card_id,
            day_of_month: Number.parseInt(transactionDate.split("-")[2] ?? "1", 10),
            is_planned: payload.is_planned,
          },
          monthYear,
        );
        setDescription("");
        setTotalValue("");
        setIsRecurringMonthly(false);
        setIsPlanned(false);
        setMessage("Pagamento fixo cadastrado. Será lançado todo mês.");
      } else {
        await api.createTransaction({
          ...payload,
          total_installments: Number.parseInt(installments, 10),
        });
        setDescription("");
        setTotalValue("");
        setIsPlanned(false);
        setMessage(
          payload.is_planned
            ? "Gasto previsto registrado (sem checklist de pagamento)."
            : "Transação registrada com sucesso.",
        );
      }
      await loadTransactions();
    } catch (err) {
      setFormError(
        err instanceof Error
          ? err.message
          : editingId
            ? "Erro ao atualizar transação"
            : "Erro ao registrar transação",
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function executeUpdate(
    payload: TransactionEditPayload,
    options?: { allInstallments?: boolean; installmentsScope?: "single" | "future" | "all"; recurringScope?: RecurringEditScope },
  ) {
    if (!editingId) return;

    setSubmitting(true);
    setFormError(null);
    setMessage(null);

    try {
      await api.updateTransaction(editingId, payload, options);
      setMessage("Transação atualizada com sucesso.");
      resetForm();
      await loadTransactions();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Erro ao atualizar transação");
    } finally {
      setSubmitting(false);
      setRecurringEditPayload(null);
    }
  }

  function handleRecurringEdit(scope: RecurringEditScope) {
    if (!recurringEditPayload) return;
    void executeUpdate(recurringEditPayload, { recurringScope: scope });
  }

  function handleInstallmentEdit(scope: "single" | "future" | "all") {
    if (!installmentEditPayload) return;
    void executeUpdate(installmentEditPayload, { installmentsScope: scope, allInstallments: scope === "all" });
    setInstallmentEditPayload(null);
  }

  function confirmDelete() {
    if (!deleteConfirmTarget) return;

    const tx = deleteConfirmTarget;
    setDeleteConfirmTarget(null);

    if (tx.total_installments > 1) {
      setInstallmentDeleteTarget(tx);
      return;
    }

    void executeDelete(tx);
  }

  async function executeDelete(
    tx: Transaction,
    options?: { allInstallments?: boolean; recurringScope?: RecurringDeleteScope },
  ) {
    setDeletingId(tx.id);
    setFormError(null);
    setMessage(null);

    try {
      await api.deleteTransaction(tx.id, options);
      if (editingId === tx.id) resetForm();
      setMessage("Transação excluída com sucesso.");
      await loadTransactions();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Erro ao excluir transação");
    } finally {
      setDeletingId(null);
      setRecurringDeleteTarget(null);
    }
  }

  function handleDelete(tx: Transaction) {
    if (tx.recurring_payment_id) {
      setRecurringDeleteTarget(tx);
      setFormError(null);
      setMessage(null);
      return;
    }

    setDeleteConfirmTarget(tx);
    setFormError(null);
    setMessage(null);
  }

  function handleInstallmentDelete(scope: "single" | "all") {
    if (!installmentDeleteTarget) return;
    void executeDelete(installmentDeleteTarget, { allInstallments: scope === "all" });
    setInstallmentDeleteTarget(null);
  }

  function handleRecurringDelete(scope: RecurringDeleteScope) {
    if (!recurringDeleteTarget) return;
    void executeDelete(recurringDeleteTarget, { recurringScope: scope });
  }

  if (usersLoading || cardsLoading) {
    return <p className="text-sm text-muted-foreground">Carregando...</p>;
  }

  if (members.length === 0) {
    return (
      <Alert variant="info">
        Cadastre os membros primeiro na aba <strong>Membros</strong> antes de registrar transações.
      </Alert>
    );
  }

  if (cards.length === 0) {
    return (
      <Alert variant="info">
        Cadastre ao menos um cartão na aba <strong>Cartões</strong> antes de registrar transações.
      </Alert>
    );
  }

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <ChoiceDialog
        open={Boolean(recurringEditPayload)}
        title="Editar pagamento fixo"
        description={
          recurringEditPayload ? (
            <>
              <strong>{recurringEditPayload.description}</strong> — onde aplicar as alterações?
            </>
          ) : undefined
        }
        loading={submitting}
        options={[
          {
            value: "single",
            label: "Somente este mês",
            description:
              "Altera só este lançamento. Os próximos meses mantêm o valor original.",
          },
          {
            value: "future",
            label: "Este e os futuros",
            description: "Atualiza este mês e todos os lançamentos futuros do fixo.",
          },
        ]}
        onChoose={(scope) => handleRecurringEdit(scope)}
        onCancel={() => setRecurringEditPayload(null)}
      />

      <ChoiceDialog
        open={Boolean(recurringDeleteTarget)}
        title="Excluir pagamento fixo"
        description={
          recurringDeleteTarget ? (
            <>
              <strong>{recurringDeleteTarget.description}</strong> — o que deseja excluir?
            </>
          ) : undefined
        }
        loading={Boolean(recurringDeleteTarget && deletingId === recurringDeleteTarget.id)}
        options={[
          {
            value: "single",
            label: "Somente este mês",
            description: "Remove só este lançamento. O fixo continua nos próximos meses.",
          },
          {
            value: "future",
            label: "Este e os futuros",
            description: "Remove deste mês em diante e desativa o pagamento fixo.",
          },
          {
            value: "all",
            label: "Todos os registros",
            description: "Remove todos os lançamentos gerados e exclui o pagamento fixo.",
            variant: "destructive",
          },
        ]}
        onChoose={(scope) => handleRecurringDelete(scope)}
        onCancel={() => setRecurringDeleteTarget(null)}
      />

      <ConfirmDialog
        open={Boolean(deleteConfirmTarget)}
        title="Excluir transação"
        description={
          deleteConfirmTarget ? (
            <>
              Excluir <strong>{deleteConfirmTarget.description}</strong>
              {deleteConfirmTarget.total_installments > 1
                ? ` (${deleteConfirmTarget.current_installment}/${deleteConfirmTarget.total_installments})`
                : ""}
              ?
            </>
          ) : (
            ""
          )
        }
        confirmLabel="Excluir"
        loading={Boolean(deleteConfirmTarget && deletingId === deleteConfirmTarget.id)}
        onConfirm={confirmDelete}
        onCancel={() => setDeleteConfirmTarget(null)}
      />

      <ChoiceDialog
        open={Boolean(installmentDeleteTarget)}
        title="Excluir parcelas"
        description={
          installmentDeleteTarget ? (
            <>
              <strong>{installmentDeleteTarget.description}</strong> — quantas parcelas excluir?
            </>
          ) : undefined
        }
        loading={Boolean(installmentDeleteTarget && deletingId === installmentDeleteTarget.id)}
        options={[
          {
            value: "single",
            label: "Somente esta parcela",
            description: "Remove apenas o lançamento deste mês.",
          },
          {
            value: "all",
            label: `Todas as ${installmentDeleteTarget?.total_installments ?? ""} parcelas`,
            description: "Remove todas as parcelas desta compra.",
            variant: "destructive",
          },
        ]}
        onChoose={(scope) => handleInstallmentDelete(scope)}
        onCancel={() => setInstallmentDeleteTarget(null)}
      />

      <ChoiceDialog
        open={Boolean(installmentEditPayload)}
        title="Aplicar alterações"
        description={
          installmentEditPayload ? (
            <>
              <strong>{installmentEditPayload.description}</strong> — em quantas parcelas aplicar?
            </>
          ) : undefined
        }
        loading={submitting}
        options={[
          {
            value: "single",
            label: "Somente esta parcela",
            description: "Altera apenas o lançamento deste mês.",
          },
          {
            value: "future",
            label: `Esta e as ${Math.max(0, editingInstallments - editingCurrentInstallment)} futuras parcelas`,
            description: "Aplica as alterações na parcela selecionada e nas próximas.",
          },
          {
            value: "all",
            label: `Todas as ${editingInstallments} parcelas`,
            description: "Aplica as alterações em todas as parcelas da compra.",
            variant: "destructive",
          },
        ]}
        onChoose={(scope) => handleInstallmentEdit(scope)}
        onCancel={() => setInstallmentEditPayload(null)}
      />

      <Card>
        <CardTitle>{editingId ? "Editar transação" : "Nova transação"}</CardTitle>
        <CardDescription>Registre compras, cartão de terceiros e parcelamentos</CardDescription>

        {loadingEdit && (
          <p className="mt-4 text-sm text-muted-foreground">Carregando transação...</p>
        )}

        <form onSubmit={handleSubmit} className="mt-4 space-y-3">
          <div className="space-y-2">
            <Label htmlFor="description">Descrição</Label>
            <Input
              id="description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Ex: Supermercado"
              required
              disabled={loadingEdit}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="total">Valor total (R$)</Label>
              <Input
                id="total"
                type="number"
                min="0.01"
                step="0.01"
                value={totalValue}
                onChange={(e) => setTotalValue(e.target.value)}
                required
                disabled={loadingEdit}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="installments">Parcelas</Label>
              <Input
                id="installments"
                type="number"
                min="1"
                max="48"
                value={installments}
                onChange={(e) => setInstallments(e.target.value)}
                required
                disabled={Boolean(editingId) || isRecurringMonthly || loadingEdit}
              />
              {editingId && (
                <p className="text-xs text-muted-foreground">
                  O número de parcelas não pode ser alterado na edição.
                </p>
              )}
              {isRecurringMonthly && (
                <p className="text-xs text-muted-foreground">
                  Pagamentos fixos não usam parcelamento.
                </p>
              )}
            </div>
          </div>

          {!editingId && (
            <div className="flex items-center gap-2 rounded-lg border p-3">
              <input
                id="recurringMonthly"
                type="checkbox"
                checked={isRecurringMonthly}
                onChange={(e) => {
                  setIsRecurringMonthly(e.target.checked);
                  if (e.target.checked) setInstallments("1");
                }}
                disabled={loadingEdit}
              />
              <Label htmlFor="recurringMonthly">
                Pagamento fixo mensual (ex: aluguel, condomínio)
              </Label>
            </div>
          )}

          <div className="flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50/60 p-3">
            <input
              id="isPlanned"
              type="checkbox"
              checked={isPlanned}
              onChange={(e) => setIsPlanned(e.target.checked)}
              disabled={loadingEdit}
            />
            <div>
              <Label htmlFor="isPlanned">Gasto previsto</Label>
              <p className="text-xs text-muted-foreground">
                Entra nos totais do mês, mas sem checkbox de pagamento — só um
                lançamento planejado.
              </p>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="category">Categoria</Label>
              <Select
                id="category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                disabled={loadingEdit}
              >
                {CATEGORIES.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="date">Data</Label>
              <Input
                id="date"
                type="date"
                value={transactionDate}
                onChange={(e) => setTransactionDate(e.target.value)}
                required
                disabled={loadingEdit}
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="card">Quem paga esta compra</Label>
            <Select
              id="card"
              value={cardId}
              onChange={(e) => setCardId(e.target.value)}
              required
              disabled={loadingEdit}
            >
              {familyCards.length > 0 && (
                <optgroup label="Caixa da família">
                  {familyCards.map((card) => (
                    <option key={card.id} value={card.id}>
                      {formatFamilyCardLabel(card)}
                    </option>
                  ))}
                </optgroup>
              )}
              {personalCards.length > 0 && (
                <optgroup label="Cartão pessoal (paga além da contribuição)">
                  {personalCards.map((card) => (
                    <option key={card.id} value={card.id}>
                      {formatCardWithOwner(card, userNameById[card.user_id] ?? "—")}
                    </option>
                  ))}
                </optgroup>
              )}
            </Select>
            <p className="text-xs text-muted-foreground">
              <strong>Família:</strong> debita do caixa formado pelas contribuições.{" "}
              <strong>Cartão pessoal:</strong> a pessoa adianta o valor e será ressarcida no
              fechamento.
            </p>
          </div>

          {isFamilyPayer ? (
            <div className="rounded-lg border border-primary/20 bg-primary/5 p-4 text-sm">
              <p className="font-medium text-primary">Pagador: Família</p>
              <p className="mt-1 text-muted-foreground">
                Este gasto debita do caixa coletivo — a soma das contribuições de todos os
                membros. Não há divisão individual: a Família paga como um só pagador.
              </p>
            </div>
          ) : (
          <div className="space-y-3 rounded-lg border p-4">
            <div className="space-y-2">
              <p className="text-sm font-medium">Quem consumiu (divide no fechamento)</p>
              {familyUser && (
                <div className="flex items-center gap-3 rounded-md border border-primary/20 bg-primary/5 px-3 py-2">
                  <input
                    id="familyOwes"
                    type="checkbox"
                    checked={familyOwes}
                    onChange={toggleFamilyOwes}
                    disabled={loadingEdit}
                  />
                  <Label htmlFor="familyOwes" className="text-sm font-medium">
                    {getConsumerLabel(familyUser)}
                  </Label>
                </div>
              )}
              <p className="text-xs text-muted-foreground">
                Marque <strong>Família</strong> quando a dívida é do grupo — debita do caixa
                coletivo e ressarcirá quem pagou no cartão pessoal.
              </p>
            </div>

            {!familyOwes && (
              <>
                <div className="flex items-center gap-2">
                  <input
                    id="splitEqually"
                    type="checkbox"
                    checked={splitEqually}
                    onChange={(e) => setSplitEqually(e.target.checked)}
                    disabled={loadingEdit}
                  />
                  <Label htmlFor="splitEqually">Dividir igualmente entre os selecionados</Label>
                </div>

                <div className="space-y-2">
                  {members.map((user) => (
                    <div key={user.id} className="flex items-center gap-3">
                      <input
                        type="checkbox"
                        checked={selectedUserIds.includes(user.id)}
                        onChange={() => toggleUser(user.id)}
                        disabled={loadingEdit}
                      />
                      <span className="min-w-24 text-sm">{user.name}</span>
                      {!splitEqually && selectedUserIds.includes(user.id) && (
                        <Input
                          type="number"
                          min="0.01"
                          step="0.01"
                          className="max-w-32"
                          value={customSplits[user.id] ?? ""}
                          onChange={(e) =>
                            setCustomSplits((current) => ({
                              ...current,
                              [user.id]: e.target.value,
                            }))
                          }
                          placeholder="0,00"
                          disabled={loadingEdit}
                        />
                      )}
                    </div>
                  ))}
                </div>
              </>
            )}

            {totalValue && (
              <p className="text-xs text-muted-foreground">
                {familyOwes ? (
                  <>
                    Dívida do grupo: {formatCurrency(Number.parseFloat(totalValue) || 0)}
                  </>
                ) : (
                  <>
                    Soma dos splits: {formatCurrency(splitsSum)} / Total:{" "}
                    {formatCurrency(Number.parseFloat(totalValue) || 0)}
                  </>
                )}
              </p>
            )}
          </div>
          )}

          {formError && <Alert variant="error">{formError}</Alert>}
          {message && <Alert variant="success">{message}</Alert>}

          <div className="flex gap-2">
          <Button type="submit" disabled={submitting || loadingEdit}>
            {submitting
              ? "Salvando..."
              : editingId
                ? "Salvar alterações"
                : isRecurringMonthly
                  ? "Cadastrar fixo mensal"
                  : isPlanned
                    ? "Registrar gasto previsto"
                    : "Registrar transação"}
          </Button>
            {editingId && (
              <Button type="button" variant="outline" onClick={resetForm} disabled={submitting}>
                Cancelar
              </Button>
            )}
          </div>
        </form>
      </Card>

      <Card>
        <CardTitle>Transações do mês</CardTitle>
        <CardDescription>Parcelas com data em {monthYear}</CardDescription>

        {!listLoading && transactions.length > 0 && (
          <div className="mt-4 space-y-3">
            <div className="space-y-2">
              <Label htmlFor="listSearch">Buscar</Label>
              <Input
                id="listSearch"
                value={listSearch}
                onChange={(e) => setListSearch(e.target.value)}
                placeholder="Descrição, categoria, cartão..."
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="space-y-2">
                <Label htmlFor="listCategory">Categoria</Label>
                <Select
                  id="listCategory"
                  value={listCategory}
                  onChange={(e) => setListCategory(e.target.value)}
                >
                  <option value="all">Todas</option>
                  {CATEGORIES.map((item) => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="listCard">Cartão</Label>
                <Select
                  id="listCard"
                  value={listCardId}
                  onChange={(e) => setListCardId(e.target.value)}
                >
                  <option value="all">Todos</option>
                  {listCardOptions.map((card) => (
                    <option key={card.id} value={card.id}>
                      {card.label}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="listType">Tipo</Label>
                <Select
                  id="listType"
                  value={listType}
                  onChange={(e) => setListType(e.target.value as "all" | "fixed" | "regular")}
                >
                  <option value="all">Todos</option>
                  <option value="fixed">Fixos</option>
                  <option value="regular">Avulsos</option>
                </Select>
              </div>
            </div>
            {(listSearch || listCategory !== "all" || listCardId !== "all" || listType !== "all") && (
              <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-muted-foreground">
                <span>
                  {filteredTransactions.length} de {transactions.length} lançamento
                  {transactions.length !== 1 ? "s" : ""}
                </span>
                <span>
                  Total filtrado: <strong>{formatCurrency(filteredTotal)}</strong>
                </span>
              </div>
            )}
          </div>
        )}

        {listLoading && <p className="mt-4 text-sm text-muted-foreground">Carregando...</p>}

        {!listLoading && (
          <ul className="mt-4 max-h-[32rem] space-y-2 overflow-y-auto">
            {filteredTransactions.map((tx) => (
              <li key={tx.id} className="rounded-lg border px-4 py-3 text-sm">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-medium">
                      {tx.description}
                      {tx.recurring_payment_id && (
                        <span className="ml-2 rounded bg-primary/10 px-1.5 py-0.5 text-xs text-primary">
                          Fixo
                        </span>
                      )}
                      {tx.is_planned && (
                        <span className="ml-2 rounded bg-amber-100 px-1.5 py-0.5 text-xs text-amber-800">
                          Previsto
                        </span>
                      )}
                    </p>
                    <p className="text-muted-foreground">
                      {tx.category} · {tx.transaction_date}
                      {tx.total_installments > 1 &&
                        ` · ${tx.current_installment}/${tx.total_installments}`}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {cardLabelById[tx.card_id] ?? `Cartão #${tx.card_id}`}
                    </p>
                  </div>
                  <div className="flex flex-col items-end gap-2">
                    <span className="font-semibold">
                      {formatCurrency(Number(tx.total_value) / tx.total_installments)}
                    </span>
                    <div className="flex gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        className="px-3 py-1"
                        onClick={() => void startEdit(tx)}
                        disabled={loadingEdit && editingId === tx.id}
                      >
                        Editar
                      </Button>
                      <Button
                        type="button"
                        variant="destructive"
                        className="px-3 py-1"
                        disabled={deletingId === tx.id}
                        onClick={() => void handleDelete(tx)}
                      >
                        {deletingId === tx.id ? "Excluindo..." : "Excluir"}
                      </Button>
                    </div>
                  </div>
                </div>
              </li>
            ))}
            {transactions.length === 0 && (
              <li className="text-sm text-muted-foreground">Nenhuma transação neste mês.</li>
            )}
            {transactions.length > 0 && filteredTransactions.length === 0 && (
              <li className="text-sm text-muted-foreground">
                Nenhuma transação encontrada com os filtros aplicados.
              </li>
            )}
          </ul>
        )}
      </Card>
    </div>
  );
}
