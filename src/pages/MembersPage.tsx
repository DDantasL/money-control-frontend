import { FormEvent, useState } from "react";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardDescription, CardTitle } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useUsers } from "@/context/UsersContext";
import { api } from "@/lib/api";
import { getMembers } from "@/lib/family";

export function MembersPage() {
  const { users, loading, error, reload } = useUsers();
  const [name, setName] = useState("");
  const [editingId, setEditingId] = useState<number | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<{ id: number; name: string } | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  function resetForm() {
    setName("");
    setEditingId(null);
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setSubmitting(true);
    setFormError(null);
    setMessage(null);

    try {
      if (editingId) {
        await api.updateUser(editingId, { name: name.trim() });
        setMessage("Membro atualizado com sucesso.");
      } else {
        await api.createUser({ name: name.trim() });
        setMessage("Membro cadastrado com sucesso.");
      }
      resetForm();
      await reload();
    } catch (err) {
      setFormError(
        err instanceof Error
          ? err.message
          : editingId
            ? "Erro ao atualizar membro"
            : "Erro ao cadastrar membro",
      );
    } finally {
      setSubmitting(false);
    }
  }

  function startEdit(userId: number, userName: string) {
    setEditingId(userId);
    setName(userName);
    setFormError(null);
    setMessage(null);
  }

  function requestDelete(userId: number, userName: string) {
    setDeleteTarget({ id: userId, name: userName });
    setFormError(null);
    setMessage(null);
  }

  async function confirmDelete() {
    if (!deleteTarget) return;

    const { id: userId } = deleteTarget;
    setDeleteTarget(null);
    setDeletingId(userId);
    setFormError(null);
    setMessage(null);

    try {
      await api.deleteUser(userId);
      if (editingId === userId) resetForm();
      setMessage("Membro excluído com sucesso.");
      await reload();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Erro ao excluir membro");
    } finally {
      setDeletingId(null);
    }
  }

  const members = getMembers(users);

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Excluir membro"
        description={
          deleteTarget ? (
            <>
              Excluir o membro <strong>{deleteTarget.name}</strong>?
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
        <CardTitle>{editingId ? "Editar membro" : "Novo membro"}</CardTitle>
        <CardDescription>Cadastre os membros da família/grupo</CardDescription>

        <form onSubmit={handleSubmit} className="mt-4 space-y-3">
          <div className="space-y-2">
            <Label htmlFor="name">Nome</Label>
            <Input
              id="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ex: Ana"
              required
            />
          </div>

          {formError && <Alert variant="error">{formError}</Alert>}
          {message && <Alert variant="success">{message}</Alert>}

          <div className="flex gap-2">
            <Button type="submit" disabled={submitting}>
              {submitting ? "Salvando..." : editingId ? "Salvar alterações" : "Cadastrar membro"}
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
        <CardTitle>Membros cadastrados</CardTitle>
        <CardDescription>Lista usada em transações e contribuições</CardDescription>

        {loading && <p className="mt-4 text-sm text-muted-foreground">Carregando...</p>}
        {error && (
          <div className="mt-4">
            <Alert variant="error">{error}</Alert>
          </div>
        )}

        {!loading && !error && (
          <ul className="mt-4 space-y-2">
            {members.map((user) => (
              <li
                key={user.id}
                className="flex items-center justify-between rounded-lg border px-4 py-3 text-sm"
              >
                <span className="font-medium">{user.name}</span>
                <div className="flex gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    className="px-3 py-1"
                    onClick={() => startEdit(user.id, user.name)}
                  >
                    Editar
                  </Button>
                  <Button
                    type="button"
                    variant="destructive"
                    className="px-3 py-1"
                    disabled={deletingId === user.id}
                    onClick={() => requestDelete(user.id, user.name)}
                  >
                    {deletingId === user.id ? "Excluindo..." : "Excluir"}
                  </Button>
                </div>
              </li>
            ))}
            {members.length === 0 && (
              <li className="text-sm text-muted-foreground">Nenhum membro cadastrado ainda.</li>
            )}
          </ul>
        )}
      </Card>
    </div>
  );
}
