import { FormEvent, useEffect, useMemo, useState } from "react";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardDescription, CardTitle } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { useMonthYear } from "@/context/MonthContext";
import { useUsers } from "@/context/UsersContext";
import { api } from "@/lib/api";
import { getContributorLabel, getContributors } from "@/lib/family";
import { formatCurrency, formatMonthYear } from "@/lib/utils";
import type { ContributionExtra, MonthlyBudget, RecurringContribution } from "@/types/api";

function budgetBaseAmount(budget: MonthlyBudget): number {
  const actual = Number(budget.actual_contribution);
  if (actual > 0) return actual;
  return Number(budget.expected_contribution);
}

function formatExtraDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function BudgetsPage() {
  const { monthYear } = useMonthYear();
  const { users, loading: usersLoading } = useUsers();
  const contributors = useMemo(() => getContributors(users), [users]);

  const [budgets, setBudgets] = useState<MonthlyBudget[]>([]);
  const [extras, setExtras] = useState<ContributionExtra[]>([]);
  const [templates, setTemplates] = useState<RecurringContribution[]>([]);
  const [loading, setLoading] = useState(true);
  const [templatesLoading, setTemplatesLoading] = useState(true);

  const [selectedUserId, setSelectedUserId] = useState("");
  const [amount, setAmount] = useState("");
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editAmount, setEditAmount] = useState("");

  const [templateUserId, setTemplateUserId] = useState("");
  const [templateAmount, setTemplateAmount] = useState("");
  const [editingTemplateId, setEditingTemplateId] = useState<number | null>(null);
  const [editTemplateAmount, setEditTemplateAmount] = useState("");
  const [editTemplateActive, setEditTemplateActive] = useState(true);

  const [submitting, setSubmitting] = useState(false);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [deletingExtraId, setDeletingExtraId] = useState<number | null>(null);
  const [deletingTemplateId, setDeletingTemplateId] = useState<number | null>(null);
  const [deleteBudgetTarget, setDeleteBudgetTarget] = useState<MonthlyBudget | null>(null);
  const [deleteExtraTarget, setDeleteExtraTarget] = useState<ContributionExtra | null>(null);
  const [deleteTemplateTarget, setDeleteTemplateTarget] = useState<RecurringContribution | null>(
    null,
  );
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const userById = useMemo(
    () => new Map(contributors.map((user) => [user.id, user])),
    [contributors],
  );

  const templateUserIds = useMemo(
    () => new Set(templates.map((item) => item.user_id)),
    [templates],
  );

  const budgetByUserId = useMemo(
    () => new Map(budgets.map((budget) => [budget.user_id, budget])),
    [budgets],
  );

  const extrasByUserId = useMemo(() => {
    const map = new Map<number, ContributionExtra[]>();
    for (const extra of extras) {
      const list = map.get(extra.user_id) ?? [];
      list.push(extra);
      map.set(extra.user_id, list);
    }
    return map;
  }, [extras]);

  const availableTemplateContributors = useMemo(
    () => contributors.filter((user) => !templateUserIds.has(user.id)),
    [contributors, templateUserIds],
  );

  function contributorName(userId: number): string {
    const user = userById.get(userId);
    return user ? getContributorLabel(user) : `Usuário ${userId}`;
  }

  function userTotal(userId: number): number {
    const budget = budgetByUserId.get(userId);
    const base = budget ? budgetBaseAmount(budget) : 0;
    const extraTotal = (extrasByUserId.get(userId) ?? []).reduce(
      (acc, item) => acc + Number(item.amount),
      0,
    );
    return base + extraTotal;
  }

  function avulsaOptionLabel(userId: number): string {
    const base = contributorName(userId);
    const total = userTotal(userId);
    if (total <= 0) return base;
    return `${base} — já ${formatCurrency(total)} neste mês`;
  }

  async function loadTemplates() {
    setTemplatesLoading(true);
    try {
      setTemplates(await api.getRecurringContributions());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao carregar contribuições padrão");
    } finally {
      setTemplatesLoading(false);
    }
  }

  async function loadBudgets() {
    setLoading(true);
    setError(null);
    try {
      const [monthBudgets, monthExtras] = await Promise.all([
        api.getBudgets(monthYear),
        api.getContributionExtras(monthYear),
      ]);
      setBudgets(monthBudgets);
      setExtras(monthExtras);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao carregar contribuições");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadTemplates();
  }, []);

  useEffect(() => {
    void loadBudgets();
  }, [monthYear]);

  useEffect(() => {
    if (contributors.length === 0) {
      setSelectedUserId("");
      return;
    }
    if (!contributors.some((user) => String(user.id) === selectedUserId)) {
      setSelectedUserId(String(contributors[0].id));
    }
  }, [contributors, selectedUserId]);

  useEffect(() => {
    if (availableTemplateContributors.length === 0) {
      setTemplateUserId("");
      return;
    }
    if (!availableTemplateContributors.some((user) => String(user.id) === templateUserId)) {
      setTemplateUserId(String(availableTemplateContributors[0].id));
    }
  }, [availableTemplateContributors, templateUserId]);

  function resetMonthForm() {
    setEditingId(null);
    setAmount("");
    setEditAmount("");
  }

  function resetTemplateForm() {
    setEditingTemplateId(null);
    setTemplateAmount("");
    setEditTemplateAmount("");
    setEditTemplateActive(true);
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!selectedUserId) return;

    setSubmitting(true);
    setMessage(null);
    setError(null);

    try {
      const userId = Number.parseInt(selectedUserId, 10);
      const extraAmount = (amount || "0").replace(",", ".");
      const parsed = Number.parseFloat(extraAmount);
      if (!Number.isFinite(parsed) || parsed <= 0) {
        setError("Informe um valor maior que zero.");
        return;
      }

      await api.createContributionExtra({
        user_id: userId,
        month_year: monthYear,
        amount: parsed.toFixed(2),
      });
      setMessage(
        `Avulsa de ${formatCurrency(parsed)} registrada para ${contributorName(userId)}.`,
      );
      resetMonthForm();
      await loadBudgets();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao salvar contribuição");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleTemplateSubmit(event: FormEvent) {
    event.preventDefault();
    if (!templateUserId) return;

    setSubmitting(true);
    setMessage(null);
    setError(null);

    try {
      await api.createRecurringContribution(
        {
          user_id: Number.parseInt(templateUserId, 10),
          expected_contribution: (templateAmount || "0").replace(",", "."),
        },
        monthYear,
      );
      setMessage("Contribuição padrão cadastrada com sucesso.");
      resetTemplateForm();
      await Promise.all([loadTemplates(), loadBudgets()]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao salvar contribuição padrão");
    } finally {
      setSubmitting(false);
    }
  }

  function startEdit(budget: MonthlyBudget) {
    setEditingId(budget.id);
    setEditAmount(String(budgetBaseAmount(budget)));
    setMessage(null);
    setError(null);
  }

  function startEditTemplate(template: RecurringContribution) {
    setEditingTemplateId(template.id);
    setEditTemplateAmount(String(template.expected_contribution));
    setEditTemplateActive(template.active);
    setMessage(null);
    setError(null);
  }

  async function handleSaveEdit(budget: MonthlyBudget) {
    setSubmitting(true);
    setMessage(null);
    setError(null);

    try {
      await api.upsertBudget({
        user_id: budget.user_id,
        month_year: monthYear,
        actual_contribution: (editAmount || "0").replace(",", "."),
      });
      setMessage("Contribuição atualizada com sucesso.");
      resetMonthForm();
      await loadBudgets();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao atualizar contribuição");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSaveTemplateEdit(template: RecurringContribution) {
    setSubmitting(true);
    setMessage(null);
    setError(null);

    try {
      await api.updateRecurringContribution(template.id, {
        expected_contribution: (editTemplateAmount || "0").replace(",", "."),
        active: editTemplateActive,
      });
      setMessage("Contribuição padrão atualizada com sucesso.");
      resetTemplateForm();
      await loadTemplates();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao atualizar contribuição padrão");
    } finally {
      setSubmitting(false);
    }
  }

  function requestDeleteBudget(budget: MonthlyBudget) {
    setDeleteBudgetTarget(budget);
    setMessage(null);
    setError(null);
  }

  function requestDeleteExtra(extra: ContributionExtra) {
    setDeleteExtraTarget(extra);
    setMessage(null);
    setError(null);
  }

  async function confirmDeleteBudget() {
    if (!deleteBudgetTarget) return;

    const budget = deleteBudgetTarget;
    setDeleteBudgetTarget(null);
    setDeletingId(budget.id);
    setMessage(null);
    setError(null);

    try {
      await api.deleteBudget(budget.id);
      if (editingId === budget.id) resetMonthForm();
      setMessage("Contribuição removida com sucesso.");
      await loadBudgets();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao remover contribuição");
    } finally {
      setDeletingId(null);
    }
  }

  async function confirmDeleteExtra() {
    if (!deleteExtraTarget) return;

    const extra = deleteExtraTarget;
    setDeleteExtraTarget(null);
    setDeletingExtraId(extra.id);
    setMessage(null);
    setError(null);

    try {
      await api.deleteContributionExtra(extra.id);
      setMessage("Avulsa removida do histórico.");
      await loadBudgets();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao remover avulsa");
    } finally {
      setDeletingExtraId(null);
    }
  }

  function requestDeleteTemplate(template: RecurringContribution) {
    setDeleteTemplateTarget(template);
    setMessage(null);
    setError(null);
  }

  async function confirmDeleteTemplate() {
    if (!deleteTemplateTarget) return;

    const template = deleteTemplateTarget;
    setDeleteTemplateTarget(null);
    setDeletingTemplateId(template.id);
    setMessage(null);
    setError(null);

    try {
      await api.deleteRecurringContribution(template.id);
      if (editingTemplateId === template.id) resetTemplateForm();
      setMessage("Contribuição padrão excluída com sucesso.");
      await loadTemplates();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao excluir contribuição padrão");
    } finally {
      setDeletingTemplateId(null);
    }
  }

  if (usersLoading) {
    return <p className="text-sm text-muted-foreground">Carregando...</p>;
  }

  if (contributors.length === 0) {
    return (
      <Alert variant="info">
        Cadastre os membros na aba <strong>Membros</strong> antes de definir contribuições.
      </Alert>
    );
  }

  const totalAmount = budgets.reduce((acc, item) => acc + userTotal(item.user_id), 0);

  return (
    <div className="space-y-4">
      <ConfirmDialog
        open={Boolean(deleteBudgetTarget)}
        title="Remover contribuição"
        description={
          deleteBudgetTarget ? (
            <>
              Remover a contribuição de{" "}
              <strong>{contributorName(deleteBudgetTarget.user_id)}</strong> em{" "}
              {formatMonthYear(monthYear)}? As avulsas do histórico deste mês também serão
              removidas.
            </>
          ) : (
            ""
          )
        }
        confirmLabel="Remover"
        loading={Boolean(deleteBudgetTarget && deletingId === deleteBudgetTarget.id)}
        onConfirm={() => void confirmDeleteBudget()}
        onCancel={() => setDeleteBudgetTarget(null)}
      />

      <ConfirmDialog
        open={Boolean(deleteExtraTarget)}
        title="Remover avulsa"
        description={
          deleteExtraTarget ? (
            <>
              Remover a avulsa de{" "}
              <strong>{formatCurrency(Number(deleteExtraTarget.amount))}</strong> de{" "}
              <strong>{contributorName(deleteExtraTarget.user_id)}</strong>?
            </>
          ) : (
            ""
          )
        }
        confirmLabel="Remover"
        loading={Boolean(deleteExtraTarget && deletingExtraId === deleteExtraTarget.id)}
        onConfirm={() => void confirmDeleteExtra()}
        onCancel={() => setDeleteExtraTarget(null)}
      />

      <ConfirmDialog
        open={Boolean(deleteTemplateTarget)}
        title="Excluir contribuição padrão"
        description={
          deleteTemplateTarget ? (
            <>
              Excluir a contribuição padrão de{" "}
              <strong>{contributorName(deleteTemplateTarget.user_id)}</strong>? Ela não será mais
              gerada nos próximos meses.
            </>
          ) : (
            ""
          )
        }
        confirmLabel="Excluir"
        loading={Boolean(deleteTemplateTarget && deletingTemplateId === deleteTemplateTarget.id)}
        onConfirm={() => void confirmDeleteTemplate()}
        onCancel={() => setDeleteTemplateTarget(null)}
      />

      {(error || message) && (
        <div className="space-y-2">
          {error && <Alert variant="error">{error}</Alert>}
          {message && <Alert variant="success">{message}</Alert>}
        </div>
      )}

      <Card>
        <CardTitle>Contribuições padrão</CardTitle>
        <CardDescription>
          Cadastre quem contribui todo mês. Ao abrir um mês novo, o valor já aparece automaticamente.
        </CardDescription>

        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          {availableTemplateContributors.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Todas as pessoas e o grupo já têm contribuição padrão cadastrada.
            </p>
          ) : (
            <form onSubmit={handleTemplateSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="templateContributor">Quem contribui</Label>
                <Select
                  id="templateContributor"
                  value={templateUserId}
                  onChange={(e) => setTemplateUserId(e.target.value)}
                  required
                >
                  {availableTemplateContributors.map((user) => (
                    <option key={user.id} value={user.id}>
                      {getContributorLabel(user)}
                    </option>
                  ))}
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="templateAmount">Valor mensal (R$)</Label>
                <Input
                  id="templateAmount"
                  type="number"
                  min="0"
                  step="0.01"
                  value={templateAmount}
                  onChange={(e) => setTemplateAmount(e.target.value)}
                  required
                />
              </div>

              <Button type="submit" disabled={submitting}>
                {submitting ? "Salvando..." : "Cadastrar padrão"}
              </Button>
            </form>
          )}

          {templatesLoading && <p className="text-sm text-muted-foreground">Carregando...</p>}

          {!templatesLoading && (
            <ul className="space-y-2">
              {templates.map((template) => (
                <li
                  key={template.id}
                  className="rounded-lg border px-4 py-3 text-sm"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="space-y-1">
                      <p className="font-medium">
                        {contributorName(template.user_id)}
                        {!template.active && (
                          <span className="ml-2 text-xs text-muted-foreground">(inativa)</span>
                        )}
                      </p>
                      {editingTemplateId === template.id ? (
                        <div className="mt-2 space-y-2">
                          <div className="space-y-1">
                            <Label htmlFor={`template-amount-${template.id}`}>Valor mensal (R$)</Label>
                            <Input
                              id={`template-amount-${template.id}`}
                              type="number"
                              min="0"
                              step="0.01"
                              value={editTemplateAmount}
                              onChange={(e) => setEditTemplateAmount(e.target.value)}
                            />
                          </div>
                          <label className="flex items-center gap-2 text-sm">
                            <input
                              type="checkbox"
                              checked={editTemplateActive}
                              onChange={(e) => setEditTemplateActive(e.target.checked)}
                            />
                            Ativa (gera nos próximos meses)
                          </label>
                        </div>
                      ) : (
                        <p className="text-muted-foreground">
                          {formatCurrency(Number(template.expected_contribution))}
                        </p>
                      )}
                    </div>

                    <div className="flex shrink-0 flex-wrap gap-2">
                      {editingTemplateId === template.id ? (
                        <>
                          <Button
                            type="button"
                            variant="outline"
                            className="px-3 py-1"
                            disabled={submitting}
                            onClick={() => void handleSaveTemplateEdit(template)}
                          >
                            {submitting ? "Salvando..." : "Salvar"}
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            className="px-3 py-1"
                            onClick={resetTemplateForm}
                          >
                            Cancelar
                          </Button>
                        </>
                      ) : (
                        <Button
                          type="button"
                          variant="outline"
                          className="px-3 py-1"
                          onClick={() => startEditTemplate(template)}
                        >
                          Editar
                        </Button>
                      )}
                      <Button
                        type="button"
                        variant="destructive"
                        className="px-3 py-1"
                        disabled={deletingTemplateId === template.id}
                        onClick={() => requestDeleteTemplate(template)}
                      >
                        {deletingTemplateId === template.id ? "Excluindo..." : "Excluir"}
                      </Button>
                    </div>
                  </div>
                </li>
              ))}
              {templates.length === 0 && (
                <li className="text-sm text-muted-foreground">
                  Nenhuma contribuição padrão. Cadastre acima para pré-preencher os meses.
                </li>
              )}
            </ul>
          )}
        </div>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardTitle>Contribuição avulsa</CardTitle>
          <CardDescription>
            Valor extra só em {formatMonthYear(monthYear)}. Soma à contribuição padrão de quem já
            contribui neste mês.
          </CardDescription>

          {contributors.length === 0 ? (
            <p className="mt-4 text-sm text-muted-foreground">
              Cadastre membros na aba Membros para registrar contribuições.
            </p>
          ) : (
            <form onSubmit={handleSubmit} className="mt-4 space-y-3">
              <div className="space-y-2">
                <Label htmlFor="contributor">Quem contribui</Label>
                <Select
                  id="contributor"
                  value={selectedUserId}
                  onChange={(e) => setSelectedUserId(e.target.value)}
                  required
                >
                  {contributors.map((user) => (
                    <option key={user.id} value={user.id}>
                      {avulsaOptionLabel(user.id)}
                    </option>
                  ))}
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="amount">Valor extra (R$)</Label>
                <Input
                  id="amount"
                  type="number"
                  min="0.01"
                  step="0.01"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  required
                />
              </div>

              <Button type="submit" disabled={submitting}>
                {submitting ? "Salvando..." : "Adicionar avulsa"}
              </Button>
            </form>
          )}
        </Card>

        <Card>
          <CardTitle>Contribuições de {formatMonthYear(monthYear)}</CardTitle>
          <CardDescription>
            Base do mês + avulsas do histórico = renda da Família (caixa coletivo)
          </CardDescription>

          {loading && <p className="mt-4 text-sm text-muted-foreground">Carregando...</p>}

          {!loading && (
            <ul className="mt-4 space-y-3">
              {budgets.map((budget) => {
                const userExtras = extrasByUserId.get(budget.user_id) ?? [];
                const base = budgetBaseAmount(budget);
                const total = userTotal(budget.user_id);

                return (
                  <li key={budget.id} className="rounded-lg border px-4 py-3 text-sm">
                    <div className="flex items-start justify-between gap-4">
                      <div className="min-w-0 flex-1 space-y-2">
                        <p className="font-medium">{contributorName(budget.user_id)}</p>
                        {editingId === budget.id ? (
                          <div className="space-y-1">
                            <Label htmlFor={`amount-${budget.id}`}>Valor base (R$)</Label>
                            <Input
                              id={`amount-${budget.id}`}
                              type="number"
                              min="0"
                              step="0.01"
                              value={editAmount}
                              onChange={(e) => setEditAmount(e.target.value)}
                            />
                          </div>
                        ) : (
                          <div className="space-y-1.5 text-muted-foreground">
                            <p>
                              Base:{" "}
                              <span className="font-medium text-foreground">
                                {formatCurrency(base)}
                              </span>
                            </p>
                            {userExtras.map((extra) => (
                              <div
                                key={extra.id}
                                className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-muted/40 px-2.5 py-1.5"
                              >
                                <p>
                                  Avulsa {formatExtraDate(extra.created_at)}:{" "}
                                  <span className="font-medium text-emerald-700">
                                    +{formatCurrency(Number(extra.amount))}
                                  </span>
                                </p>
                                <Button
                                  type="button"
                                  variant="ghost"
                                  className="h-auto px-2 py-1 text-xs text-destructive"
                                  disabled={deletingExtraId === extra.id}
                                  onClick={() => requestDeleteExtra(extra)}
                                >
                                  {deletingExtraId === extra.id ? "Removendo..." : "Remover"}
                                </Button>
                              </div>
                            ))}
                            {userExtras.length > 0 && (
                              <p className="pt-0.5 font-semibold text-foreground">
                                Total: {formatCurrency(total)}
                              </p>
                            )}
                          </div>
                        )}
                      </div>

                      <div className="flex shrink-0 flex-wrap gap-2">
                        {editingId === budget.id ? (
                          <>
                            <Button
                              type="button"
                              variant="outline"
                              className="px-3 py-1"
                              disabled={submitting}
                              onClick={() => void handleSaveEdit(budget)}
                            >
                              {submitting ? "Salvando..." : "Salvar"}
                            </Button>
                            <Button
                              type="button"
                              variant="outline"
                              className="px-3 py-1"
                              onClick={resetMonthForm}
                            >
                              Cancelar
                            </Button>
                          </>
                        ) : (
                          <Button
                            type="button"
                            variant="outline"
                            className="px-3 py-1"
                            onClick={() => startEdit(budget)}
                          >
                            Editar base
                          </Button>
                        )}
                        <Button
                          type="button"
                          variant="destructive"
                          className="px-3 py-1"
                          disabled={deletingId === budget.id}
                          onClick={() => requestDeleteBudget(budget)}
                        >
                          {deletingId === budget.id ? "Removendo..." : "Remover"}
                        </Button>
                      </div>
                    </div>
                  </li>
                );
              })}
              {budgets.length === 0 && (
                <li className="text-sm text-muted-foreground">
                  Nenhuma contribuição neste mês. Cadastre um padrão acima ou adicione uma avulsa.
                </li>
              )}
            </ul>
          )}

          {budgets.length > 0 && (
            <p className="mt-4 text-sm text-muted-foreground">
              Total no mês: <strong>{formatCurrency(totalAmount)}</strong>
            </p>
          )}
        </Card>
      </div>
    </div>
  );
}
