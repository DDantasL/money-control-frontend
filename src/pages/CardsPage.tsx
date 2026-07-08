import { FormEvent, useEffect, useMemo, useState } from "react";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardDescription, CardTitle } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { useCards } from "@/context/CardsContext";
import { useUsers } from "@/context/UsersContext";
import { api } from "@/lib/api";
import { formatCardName } from "@/lib/utils";
import { getMembers, getPersonalCards } from "@/lib/family";
import type { PaymentCard } from "@/types/api";

export function CardsPage() {
  const { users, loading: usersLoading } = useUsers();
  const { cards, loading: cardsLoading, error, reload } = useCards();
  const members = getMembers(users);
  const userNameById = Object.fromEntries(users.map((user) => [user.id, user.name]));

  const [userId, setUserId] = useState("");
  const [name, setName] = useState("");
  const [nickname, setNickname] = useState("");
  const [editingId, setEditingId] = useState<number | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<{ id: number; name: string } | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (members.length > 0 && !userId && !editingId) {
      setUserId(String(members[0].id));
    }
  }, [members, userId, editingId]);

  function resetForm() {
    setEditingId(null);
    setName("");
    setNickname("");
    if (members.length > 0) {
      setUserId(String(members[0].id));
    }
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setSubmitting(true);
    setFormError(null);
    setMessage(null);

    const resolvedUserId = Number.parseInt(userId || String(members[0]?.id ?? ""), 10);
    if (!Number.isFinite(resolvedUserId)) {
      setFormError("Selecione o dono do cartão.");
      setSubmitting(false);
      return;
    }

    const payload = {
      user_id: resolvedUserId,
      name: name.trim(),
      nickname: nickname.trim() || null,
    };

    try {
      if (editingId) {
        await api.updateCard(editingId, payload);
        setMessage("Cartão atualizado com sucesso.");
      } else {
        await api.createCard(payload);
        setMessage("Cartão cadastrado com sucesso.");
      }
      resetForm();
      await reload();
    } catch (err) {
      setFormError(
        err instanceof Error
          ? err.message
          : editingId
            ? "Erro ao atualizar cartão"
            : "Erro ao cadastrar cartão",
      );
    } finally {
      setSubmitting(false);
    }
  }

  function startEdit(card: PaymentCard) {
    setEditingId(card.id);
    setUserId(String(card.user_id));
    setName(card.name);
    setNickname(card.nickname ?? "");
    setFormError(null);
    setMessage(null);
  }

  const activeCards = useMemo(
    () =>
      getPersonalCards(cards, users).sort((a, b) => {
        const ownerA = userNameById[a.user_id] ?? "";
        const ownerB = userNameById[b.user_id] ?? "";
        return (
          ownerA.localeCompare(ownerB, "pt-BR") ||
          formatCardName(a).localeCompare(formatCardName(b), "pt-BR")
        );
      }),
    [cards, users, userNameById],
  );

  function handleDelete(cardId: number, cardName: string) {
    setDeleteTarget({ id: cardId, name: cardName });
    setFormError(null);
    setMessage(null);
  }

  async function confirmDelete() {
    if (!deleteTarget) return;

    const { id: cardId } = deleteTarget;
    setDeleteTarget(null);
    setDeletingId(cardId);
    setFormError(null);
    setMessage(null);

    try {
      await api.deleteCard(cardId);
      if (editingId === cardId) resetForm();
      setMessage("Cartão excluído com sucesso.");
      await reload();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Erro ao excluir cartão");
    } finally {
      setDeletingId(null);
    }
  }

  if (usersLoading || cardsLoading) {
    return <p className="text-sm text-muted-foreground">Carregando...</p>;
  }

  if (members.length === 0) {
    return (
      <Alert variant="info">
        Cadastre os membros na aba <strong>Membros</strong> antes de registrar cartões.
      </Alert>
    );
  }

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Excluir cartão"
        description={
          deleteTarget ? (
            <>
              Excluir o cartão <strong>{deleteTarget.name}</strong>? As transações já lançadas nele
              serão mantidas no histórico.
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
        <CardTitle>{editingId ? "Editar cartão" : "Novo cartão"}</CardTitle>
        <CardDescription>
          Um membro pode ter vários cartões (Nubank, Mercado Pago, cartão adicional, etc.)
        </CardDescription>

        <form onSubmit={handleSubmit} className="mt-4 space-y-3">
          <div className="space-y-2">
            <Label htmlFor="owner">Dono do cartão</Label>
            <Select
              id="owner"
              value={userId}
              onChange={(e) => setUserId(e.target.value)}
              required
            >
              {members.map((user) => (
                <option key={user.id} value={user.id}>
                  {user.name}
                </option>
              ))}
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="cardName">Nome do cartão</Label>
            <Input
              id="cardName"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ex: Nubank, Mercado Pago"
              required
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="nickname">Apelido (opcional)</Label>
            <Input
              id="nickname"
              value={nickname}
              onChange={(e) => setNickname(e.target.value)}
              placeholder="Ex: Compras da casa"
            />
          </div>

          {formError && <Alert variant="error">{formError}</Alert>}
          {message && <Alert variant="success">{message}</Alert>}

          <div className="flex gap-2">
            <Button type="submit" disabled={submitting}>
              {submitting ? "Salvando..." : editingId ? "Salvar alterações" : "Cadastrar cartão"}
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
        <CardTitle>Cartões cadastrados</CardTitle>
        <CardDescription>Usados ao registrar transações</CardDescription>

        {error && (
          <div className="mt-4">
            <Alert variant="error">{error}</Alert>
          </div>
        )}

        <ul className="mt-4 space-y-2">
          {activeCards.map((card) => (
            <li
              key={card.id}
              className="flex items-center justify-between rounded-lg border px-4 py-3 text-sm"
            >
              <div>
                <p className="font-medium">{formatCardName(card)}</p>
                <p className="text-muted-foreground">{userNameById[card.user_id] ?? "—"}</p>
              </div>
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="outline"
                  className="px-3 py-1"
                  onClick={() => startEdit(card)}
                >
                  Editar
                </Button>
                <Button
                  type="button"
                  variant="destructive"
                  className="px-3 py-1"
                  disabled={deletingId === card.id}
                  onClick={() => void handleDelete(card.id, formatCardName(card))}
                >
                  {deletingId === card.id ? "Excluindo..." : "Excluir"}
                </Button>
              </div>
            </li>
          ))}
          {activeCards.length === 0 && (
            <li className="text-sm text-muted-foreground">Nenhum cartão cadastrado ainda.</li>
          )}
        </ul>
      </Card>
    </div>
  );
}
