import { FormEvent, useEffect, useState } from "react";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardDescription, CardTitle } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { CATEGORIES } from "@/constants/categories";
import { useMonthYear } from "@/context/MonthContext";
import { api } from "@/lib/api";
import { formatCurrency, formatMonthYear } from "@/lib/utils";
import type { SpendingLimit } from "@/types/api";

export function LimitsPage() {
  const { monthYear } = useMonthYear();

  const [limitType, setLimitType] = useState<"global" | "category">("global");
  const [category, setCategory] = useState<string>(CATEGORIES[0]);
  const [limitValue, setLimitValue] = useState("");
  const [editingId, setEditingId] = useState<number | null>(null);
  const [limits, setLimits] = useState<SpendingLimit[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<SpendingLimit | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function loadLimits() {
    setLoading(true);
    try {
      setLimits(await api.getSpendingLimits(monthYear));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao carregar limites");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadLimits();
  }, [monthYear]);

  function resetForm() {
    setEditingId(null);
    setLimitType("global");
    setCategory(CATEGORIES[0]);
    setLimitValue("");
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setSubmitting(true);
    setMessage(null);
    setError(null);

    try {
      if (editingId) {
        await api.updateSpendingLimit(editingId, {
          limit_value: limitValue.replace(",", "."),
        });
        setMessage("Limite atualizado com sucesso.");
      } else {
        await api.upsertSpendingLimit({
          month_year: monthYear,
          category: limitType === "global" ? null : category,
          limit_value: limitValue.replace(",", "."),
        });
        setMessage("Limite salvo com sucesso.");
      }
      resetForm();
      await loadLimits();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : editingId
            ? "Erro ao atualizar limite"
            : "Erro ao salvar limite",
      );
    } finally {
      setSubmitting(false);
    }
  }

  function startEdit(limit: SpendingLimit) {
    setEditingId(limit.id);
    setLimitType(limit.category ? "category" : "global");
    setCategory(limit.category ?? CATEGORIES[0]);
    setLimitValue(String(limit.limit_value));
    setError(null);
    setMessage(null);
  }

  function requestDelete(limit: SpendingLimit) {
    setDeleteTarget(limit);
    setMessage(null);
    setError(null);
  }

  async function confirmDelete() {
    if (!deleteTarget) return;

    const limit = deleteTarget;
    setDeleteTarget(null);
    setDeletingId(limit.id);
    setMessage(null);
    setError(null);

    try {
      await api.deleteSpendingLimit(limit.id);
      if (editingId === limit.id) resetForm();
      setMessage("Limite excluído com sucesso.");
      await loadLimits();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao excluir limite");
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Excluir limite"
        description={
          deleteTarget ? (
            <>
              Excluir o limite <strong>{deleteTarget.category ?? "Limite global"}</strong>?
            </>
          ) : (
            ""
          )
        }
        confirmLabel="Excluir"
        loading={Boolean(deleteTarget && deletingId === deleteTarget.id)}
        onConfirm={() => void confirmDelete()}
        onCancel={() => setDeleteTarget(null)}
      />

      <Card>
        <CardTitle>{editingId ? "Editar limite" : "Novo limite"}</CardTitle>
        <CardDescription>
          Alerta amarelo em 80% e vermelho ao ultrapassar 100% no dashboard
        </CardDescription>

        <form onSubmit={handleSubmit} className="mt-4 space-y-3">
          {!editingId && (
            <>
              <div className="space-y-2">
                <Label htmlFor="limitType">Tipo de limite</Label>
                <Select
                  id="limitType"
                  value={limitType}
                  onChange={(e) => setLimitType(e.target.value as "global" | "category")}
                >
                  <option value="global">Global do mês</option>
                  <option value="category">Por categoria</option>
                </Select>
              </div>

              {limitType === "category" && (
                <div className="space-y-2">
                  <Label htmlFor="limitCategory">Categoria</Label>
                  <Select
                    id="limitCategory"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                  >
                    {CATEGORIES.map((item) => (
                      <option key={item} value={item}>
                        {item}
                      </option>
                    ))}
                  </Select>
                </div>
              )}
            </>
          )}

          {editingId && (
            <p className="text-sm text-muted-foreground">
              Editando:{" "}
              <strong>
                {limits.find((item) => item.id === editingId)?.category ?? "Limite global"}
              </strong>
            </p>
          )}

          <div className="space-y-2">
            <Label htmlFor="limitValue">Valor do teto (R$)</Label>
            <Input
              id="limitValue"
              type="number"
              min="0.01"
              step="0.01"
              value={limitValue}
              onChange={(e) => setLimitValue(e.target.value)}
              required
            />
          </div>

          {error && <Alert variant="error">{error}</Alert>}
          {message && <Alert variant="success">{message}</Alert>}

          <div className="flex gap-2">
            <Button type="submit" disabled={submitting}>
              {submitting ? "Salvando..." : editingId ? "Salvar alterações" : "Salvar limite"}
            </Button>
            {editingId && (
              <Button type="button" variant="outline" onClick={resetForm}>
                Cancelar
              </Button>
            )}
          </div>
        </form>
      </Card>

      <Card>
        <CardTitle>Limites de {formatMonthYear(monthYear)}</CardTitle>
        <CardDescription>Limites cadastrados para este mês</CardDescription>

        {loading && <p className="mt-4 text-sm text-muted-foreground">Carregando...</p>}

        {!loading && (
          <ul className="mt-4 space-y-2">
            {limits.map((limit) => (
              <li
                key={limit.id}
                className="flex items-center justify-between rounded-lg border px-4 py-3 text-sm"
              >
                <span className="font-medium">{limit.category ?? "Limite global"}</span>
                <div className="flex items-center gap-2">
                  <span>{formatCurrency(Number(limit.limit_value))}</span>
                  <Button
                    type="button"
                    variant="outline"
                    className="px-3 py-1"
                    onClick={() => startEdit(limit)}
                  >
                    Editar
                  </Button>
                  <Button
                    type="button"
                    variant="destructive"
                    className="px-3 py-1"
                    disabled={deletingId === limit.id}
                    onClick={() => requestDelete(limit)}
                  >
                    {deletingId === limit.id ? "Excluindo..." : "Excluir"}
                  </Button>
                </div>
              </li>
            ))}
            {limits.length === 0 && (
              <li className="text-sm text-muted-foreground">Nenhum limite cadastrado.</li>
            )}
          </ul>
        )}
      </Card>
    </div>
  );
}
