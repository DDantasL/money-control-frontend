export type LimitAlertLevel = "ok" | "warning" | "exceeded";

export interface CategorySpending {
  category: string;
  total: number;
  percentage: number;
}

export interface CardSpending {
  card_id: number;
  card_name: string;
  user_id: number;
  user_name: string;
  total: number;
  percentage: number;
  transaction_count: number;
}

export interface TransactionSplitDetail {
  user_id: number;
  user_name: string;
  split_value: number;
}

export interface TransactionDetail {
  id: number;
  description: string;
  category: string;
  transaction_date: string;
  total_value: number;
  installment_amount: number;
  total_installments: number;
  current_installment: number;
  card_id: number;
  card_name: string;
  paid_by_user_id: number;
  paid_by_user_name: string;
  paid_from_family_pool: boolean;
  is_planned?: boolean;
  splits: TransactionSplitDetail[];
}

export interface LimitProgress {
  category: string | null;
  limit_value: number;
  spent: number;
  percentage: number;
  alert_level: LimitAlertLevel;
}

export interface MemberBalance {
  user_id: number;
  user_name: string;
  actual_contribution: number;
  card_spent_for_others: number;
  individual_expenses: number;
  balance: number;
}

export interface TransferSuggestion {
  from_user_id: number;
  from_user_name: string;
  to_user_id: number;
  to_user_name: string;
  amount: number;
}

export interface PaymentChecklistStatus {
  paid_card_ids: number[];
  paid_transaction_ids: number[];
}

export interface MonthlyDashboard {
  month_year: string;
  total_spent: number;
  total_contributions: number;
  family_pool_spent: number;
  family_pool_balance: number;
  personal_card_spent: number;
  spending_by_category: CategorySpending[];
  spending_by_card: CardSpending[];
  transaction_details: TransactionDetail[];
  limit_progress: LimitProgress[];
  member_balances: MemberBalance[];
  transfer_suggestions: TransferSuggestion[];
  payment_checklist: PaymentChecklistStatus;
}
