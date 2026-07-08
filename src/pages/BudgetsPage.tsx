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
import type { MonthlyBudget, RecurringContribution } from "@/types/api";

function budgetAmount(budget: MonthlyBudget): number {
  const actual = Number(budget.actual_contribution);
  if (actual > 0) return actual;
  return Number(budget.expected_contribution);
}

export function BudgetsPage() {
  const { monthYear } = useMonthYear();
  const { users, loading: usersLoading } = useUsers();
  const contributors = useMemo(() => getContributors(users), [users]);

  const [budgets, setBudgets] = useState<MonthlyBudget[]>([]);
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
  const [deletingTemplateId, setDeletingTemplateId] = useState<number | null>(null);
  const [deleteBudgetTarget, setDeleteBudgetTarget] = useState<MonthlyBudget | null>(null);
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

  const availableContributors = useMemo(
    () => contributors.filter((user) => !budgets.some((budget) => budget.user_id === user.id)),
    [contributors, budgets],
  );

  const availableTemplateContributors = useMemo(
    () => contributors.filter((user) => !templateUserIds.has(user.id)),
    [contributors, templateUserIds],
  );

  function contributorName(userId: number): string {
    const user = userById.get(userId);
    return user ? getContributorLabel(user) : `Usuário ${userId}`;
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
      setBudgets(await api.getBudgets(monthYear));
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
    if (availableContributors.length === 0) {
      setSelectedUserId("");
      return;
    }
    if (!availableContributors.some((user) => String(user.id) === selectedUserId)) {
      setSelectedUserId(String(availableContributors[0].id));
    }
  }, [availableContributors, selectedUserId]);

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
      await api.upsertBudget({
        user_id: Number.parseInt(selectedUserId, 10),
        month_year: monthYear,
        actual_contribution: (amount || "0").replace(",", "."),
      });
      setMessage("Contribuição adicionada com sucesso.");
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
    setEditAmount(String(budgetAmount(budget)));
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

  const totalAmount = budgets.reduce((acc, item) => acc + budgetAmount(item), 0);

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
              {formatMonthYear(monthYear)}?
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
            Adicione uma contribuição extra só para {formatMonthYear(monthYear)}, sem repetir nos
            próximos meses.
          </CardDescription>

          {availableContributors.length === 0 ? (
            <p className="mt-4 text-sm text-muted-foreground">
              Todas as pessoas e o grupo já têm contribuição neste mês.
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
                  {availableContributors.map((user) => (
                    <option key={user.id} value={user.id}>
                      {getContributorLabel(user)}
                    </option>
                  ))}
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="amount">Valor (R$)</Label>
                <Input
                  id="amount"
                  type="number"
                  min="0"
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
            Soma das contribuições = renda da Família (caixa coletivo)
          </CardDescription>

          {loading && <p className="mt-4 text-sm text-muted-foreground">Carregando...</p>}

          {!loading && (
            <ul className="mt-4 space-y-3">
              {budgets.map((budget) => (
                <li key={budget.id} className="rounded-lg border px-4 py-3 text-sm">
                  <div className="flex items-start justify-between gap-4">
                    <div className="space-y-1">
                      <p className="font-medium">{contributorName(budget.user_id)}</p>
                      {editingId === budget.id ? (
                        <div className="mt-2 space-y-1">
                          <Label htmlFor={`amount-${budget.id}`}>Valor (R$)</Label>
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
                        <p className="text-muted-foreground">
                          {formatCurrency(budgetAmount(budget))}
                        </p>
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
                          Editar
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
              ))}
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
