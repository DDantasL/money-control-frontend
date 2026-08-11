import type { MonthlyDashboard } from "@/types/dashboard";
import type { Account, AuthStatus, ContributionExtra, MonthlyBudget, PaymentCard, RecurringContribution, RecurringPayment, SpendingLimit, TokenResponse, Transaction, TransactionDetail, User } from "@/types/api";

class ApiError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ApiError";
  }
}

let authToken: string | null = null;

export function setAuthToken(token: string | null) {
  authToken = token;
}

export function getAuthToken() {
  return authToken;
}

async function parseErrorMessage(response: Response): Promise<string> {
  const body = await response.json().catch(() => null);
  if (!body?.detail) return response.statusText || "Erro na requisição";
  if (typeof body.detail === "string") return body.detail;
  if (Array.isArray(body.detail)) {
    return body.detail
      .map((item: { msg?: string }) => item.msg ?? "Erro de validação")
      .join(", ");
  }
  return "Erro na requisição";
}

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(options?.headers as Record<string, string> | undefined),
  };

  if (authToken) {
    headers.Authorization = `Bearer ${authToken}`;
  }

  const response = await fetch(`/api/v1${path}`, {
    ...options,
    headers,
  });

  if (!response.ok) {
    throw new ApiError(await parseErrorMessage(response));
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return response.json() as Promise<T>;
}

function toNumber(value: string | number): number {
  return typeof value === "number" ? value : Number.parseFloat(value);
}

function normalizeDashboard(raw: MonthlyDashboard): MonthlyDashboard {
  return {
    ...raw,
    total_spent: toNumber(raw.total_spent as string | number),
    total_contributions: toNumber(raw.total_contributions as string | number),
    family_pool_spent: toNumber((raw.family_pool_spent ?? 0) as string | number),
    family_pool_balance: toNumber((raw.family_pool_balance ?? 0) as string | number),
    personal_card_spent: toNumber((raw.personal_card_spent ?? 0) as string | number),
    spending_by_category: raw.spending_by_category.map((item) => ({
      ...item,
      total: toNumber(item.total as string | number),
    })),
    spending_by_card: (raw.spending_by_card ?? []).map((item) => ({
      ...item,
      total: toNumber(item.total as string | number),
    })),
    transaction_details: (raw.transaction_details ?? []).map((item) => ({
      ...item,
      total_value: toNumber(item.total_value as string | number),
      installment_amount: toNumber(item.installment_amount as string | number),
      splits: item.splits.map((split) => ({
        ...split,
        split_value: toNumber(split.split_value as string | number),
      })),
    })),
    limit_progress: raw.limit_progress.map((item) => ({
      ...item,
      limit_value: toNumber(item.limit_value as string | number),
      spent: toNumber(item.spent as string | number),
    })),
    member_balances: raw.member_balances.map((item) => ({
      ...item,
      actual_contribution: toNumber(item.actual_contribution as string | number),
      card_spent_for_others: toNumber(item.card_spent_for_others as string | number),
      individual_expenses: toNumber(item.individual_expenses as string | number),
      balance: toNumber(item.balance as string | number),
    })),
    transfer_suggestions: raw.transfer_suggestions.map((item) => ({
      ...item,
      amount: toNumber(item.amount as string | number),
    })),
    payment_checklist: {
      paid_card_ids: raw.payment_checklist?.paid_card_ids ?? [],
      paid_transaction_ids: raw.payment_checklist?.paid_transaction_ids ?? [],
    },
  };
}

export const api = {
  getAuthStatus: () => request<AuthStatus>("/auth/status"),

  login: (payload: { email: string; password: string }) =>
    request<TokenResponse>("/auth/login", { method: "POST", body: JSON.stringify(payload) }),

  setup: (payload: { email: string; password: string }) =>
    request<TokenResponse>("/auth/setup", { method: "POST", body: JSON.stringify(payload) }),

  getMe: () => request<Account>("/auth/me"),

  getUsers: () => request<User[]>("/users"),

  createUser: (payload: { name: string }) =>
    request<User>("/users", { method: "POST", body: JSON.stringify(payload) }),

  deleteUser: (userId: number) =>
    request<void>(`/users/${userId}`, { method: "DELETE" }),

  updateUser: (userId: number, payload: { name: string }) =>
    request<User>(`/users/${userId}`, { method: "PATCH", body: JSON.stringify(payload) }),

  getCards: (userId?: number, activeOnly = true) =>
    request<PaymentCard[]>(
      userId
        ? `/cards?user_id=${userId}&active_only=${activeOnly ? "true" : "false"}`
        : `/cards?active_only=${activeOnly ? "true" : "false"}`,
    ),

  createCard: (payload: {
    user_id: number;
    name: string;
    nickname?: string | null;
  }) => request<PaymentCard>("/cards", { method: "POST", body: JSON.stringify(payload) }),

  deleteCard: (cardId: number) =>
    request<void>(`/cards/${cardId}`, { method: "DELETE" }),

  updateCard: (
    cardId: number,
    payload: { user_id: number; name: string; nickname?: string | null },
  ) => request<PaymentCard>(`/cards/${cardId}`, { method: "PATCH", body: JSON.stringify(payload) }),

  getBudgets: (monthYear: string) =>
    request<MonthlyBudget[]>(`/budgets?month_year=${monthYear}`),

  upsertBudget: (payload: {
    user_id: number;
    month_year: string;
    actual_contribution: string;
  }) => request<MonthlyBudget>("/budgets", { method: "POST", body: JSON.stringify(payload) }),

  deleteBudget: (budgetId: number) =>
    request<void>(`/budgets/${budgetId}`, { method: "DELETE" }),

  getContributionExtras: async (monthYear: string) => {
    const items = await request<ContributionExtra[]>(
      `/contribution-extras?month_year=${monthYear}`,
    );
    return items.map((item) => ({
      ...item,
      amount: toNumber(item.amount as string | number),
    }));
  },

  createContributionExtra: (payload: {
    user_id: number;
    month_year: string;
    amount: string;
  }) =>
    request<ContributionExtra>("/contribution-extras", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  deleteContributionExtra: (extraId: number) =>
    request<void>(`/contribution-extras/${extraId}`, { method: "DELETE" }),

  getRecurringContributions: () => request<RecurringContribution[]>("/recurring-contributions"),

  createRecurringContribution: (
    payload: { user_id: number; expected_contribution: string },
    monthYear?: string,
  ) =>
    request<RecurringContribution>(
      `/recurring-contributions${monthYear ? `?month_year=${monthYear}` : ""}`,
      { method: "POST", body: JSON.stringify(payload) },
    ),

  updateRecurringContribution: (
    contributionId: number,
    payload: { expected_contribution: string; active: boolean },
  ) =>
    request<RecurringContribution>(`/recurring-contributions/${contributionId}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),

  deleteRecurringContribution: (contributionId: number) =>
    request<void>(`/recurring-contributions/${contributionId}`, { method: "DELETE" }),

  getSpendingLimits: (monthYear: string) =>
    request<SpendingLimit[]>(`/spending-limits?month_year=${monthYear}`),

  upsertSpendingLimit: (payload: {
    month_year: string;
    category: string | null;
    limit_value: string;
  }) =>
    request<SpendingLimit>("/spending-limits", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  deleteSpendingLimit: (limitId: number) =>
    request<void>(`/spending-limits/${limitId}`, { method: "DELETE" }),

  updateSpendingLimit: (limitId: number, payload: { limit_value: string }) =>
    request<SpendingLimit>(`/spending-limits/${limitId}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),

  getTransactions: (monthYear: string) =>
    request<Transaction[]>(`/transactions?month_year=${monthYear}`),

  getTransaction: (transactionId: number) =>
    request<TransactionDetail>(`/transactions/${transactionId}`),

  createTransaction: (payload: {
    description: string;
    total_value: string;
    category: string;
    transaction_date: string;
    total_installments: number;
    card_id: number;
    is_planned?: boolean;
    splits: { user_id: number; split_value: string }[];
  }) =>
    request<Transaction[]>("/transactions", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  deleteTransaction: (
    transactionId: number,
    options?: { allInstallments?: boolean; recurringScope?: "single" | "future" | "all" },
  ) => {
    const params = new URLSearchParams();
    if (options?.allInstallments) params.set("all_installments", "true");
    if (options?.recurringScope) params.set("recurring_scope", options.recurringScope);
    const query = params.toString();
    return request<void>(`/transactions/${transactionId}${query ? `?${query}` : ""}`, {
      method: "DELETE",
    });
  },

  updateTransaction: (
    transactionId: number,
    payload: {
      description: string;
      total_value: string;
      category: string;
      transaction_date: string;
      card_id: number;
      is_planned?: boolean;
      splits: { user_id: number; split_value: string }[];
    },
    options?: {
      allInstallments?: boolean;
      installmentsScope?: "single" | "future" | "all";
      recurringScope?: "single" | "future";
    },
  ) => {
    const params = new URLSearchParams();
    if (options?.installmentsScope) params.set("installments_scope", options.installmentsScope);
    else if (options?.allInstallments) params.set("all_installments", "true");
    if (options?.recurringScope) params.set("recurring_scope", options.recurringScope);
    const query = params.toString();
    return request<Transaction>(
      `/transactions/${transactionId}${query ? `?${query}` : ""}`,
      { method: "PATCH", body: JSON.stringify(payload) },
    );
  },

  getDashboard: async (monthYear: string) =>
    normalizeDashboard(await request<MonthlyDashboard>(`/dashboard/${monthYear}`)),

  upsertPaymentChecklist: (payload: {
    month_year: string;
    card_id?: number | null;
    transaction_id?: number | null;
    checked: boolean;
  }) =>
    request<{
      id: number;
      month_year: string;
      card_id: number | null;
      transaction_id: number | null;
      checked: boolean;
    }>("/payment-checklist", {
      method: "PUT",
      body: JSON.stringify(payload),
    }),

  getRecurringPayments: () => request<RecurringPayment[]>("/recurring-payments"),

  getRecurringPayment: (paymentId: number) =>
    request<RecurringPayment>(`/recurring-payments/${paymentId}`),

  createRecurringPayment: (
    payload: {
      description: string;
      total_value: string;
      category: string;
      card_id: number;
      day_of_month: number;
      is_planned?: boolean;
    },
    monthYear?: string,
  ) =>
    request<RecurringPayment>(
      `/recurring-payments${monthYear ? `?month_year=${monthYear}` : ""}`,
      { method: "POST", body: JSON.stringify(payload) },
    ),

  updateRecurringPayment: (
    paymentId: number,
    payload: {
      description: string;
      total_value: string;
      category: string;
      card_id: number;
      day_of_month: number;
      active: boolean;
    },
  ) =>
    request<RecurringPayment>(`/recurring-payments/${paymentId}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),

  deleteRecurringPayment: (paymentId: number) =>
    request<void>(`/recurring-payments/${paymentId}`, { method: "DELETE" }),
};

export { ApiError };
