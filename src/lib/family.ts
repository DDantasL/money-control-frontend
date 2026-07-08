import type { PaymentCard, User } from "@/types/api";

export function isFamilyUser(user: User): boolean {
  return Boolean(user.is_family);
}

export function getMembers(users: User[]): User[] {
  return users.filter((user) => !isFamilyUser(user));
}

export function isFamilyCard(card: PaymentCard, users: User[]): boolean {
  const owner = users.find((user) => user.id === card.user_id);
  return owner ? isFamilyUser(owner) : false;
}

export function getFamilyCards(cards: PaymentCard[], users: User[]): PaymentCard[] {
  return cards.filter((card) => isFamilyCard(card, users) && card.active !== false);
}

export function getPersonalCards(cards: PaymentCard[], users: User[]): PaymentCard[] {
  return cards.filter((card) => !isFamilyCard(card, users) && card.active !== false);
}

export function formatFamilyCardLabel(card: PaymentCard): string {
  return `Família — ${card.nickname ? `${card.name} — ${card.nickname}` : card.name} (renda das contribuições)`;
}

export function getFamilyUser(users: User[]): User | undefined {
  return users.find((user) => isFamilyUser(user));
}

export function getContributors(users: User[]): User[] {
  const members = getMembers(users);
  const family = getFamilyUser(users);
  return family ? [...members, family] : members;
}

export function getContributorLabel(user: User): string {
  return isFamilyUser(user) ? `${user.name} (grupo)` : user.name;
}

export function getConsumerLabel(user: User): string {
  return isFamilyUser(user) ? `${user.name} — dívida do grupo` : user.name;
}

export function isFamilyCardId(
  cardId: number | string,
  cards: PaymentCard[],
  users: User[],
): boolean {
  const id = typeof cardId === "string" ? Number.parseInt(cardId, 10) : cardId;
  const card = cards.find((item) => item.id === id);
  return card ? isFamilyCard(card, users) : false;
}
