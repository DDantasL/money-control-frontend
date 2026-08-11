export interface User {
  id: number;
  name: string;
  is_family?: boolean;
}

export interface Account {
  id: number;
  email: string;
  created_at: string;
}

export interface AuthStatus {
  setup_required: boolean;
}

export interface TokenResponse {
  access_token: string;
  token_type: string;
}

export interface PaymentCard {
  id: number;
  user_id: number;
  name: string;
  nickname: string | null;
  active?: boolean;
}

export interface MonthlyBudget {
  id: number;
  user_id: number;
  month_year: string;
  expected_contribution: string | number;
  actual_contribution: string | number;
}

export interface ContributionExtra {
  id: number;
  user_id: number;
  month_year: string;
  amount: string | number;
  created_at: string;
}

export interface TransactionSplitInput {
  user_id: number;
  split_value: string | number;
}

export interface TransactionSplit {
  user_id: number;
  split_value: string | number;
}

export interface Transaction {
  id: number;
  description: string;
  total_value: string | number;
  category: string;
  transaction_date: string;
  total_installments: number;
  current_installment: number;
  card_id: number;
  parent_transaction_id: number | null;
  recurring_payment_id?: number | null;
  is_planned?: boolean;
}

export interface TransactionDetail extends Transaction {
  splits: TransactionSplit[];
}

export interface SpendingLimit {
  id: number;
  month_year: string;
  category: string | null;
  user_id: number | null;
  limit_value: string | number;
}

export interface RecurringContribution {
  id: number;
  user_id: number;
  expected_contribution: string | number;
  active: boolean;
}

export interface RecurringPayment {
  id: number;
  description: string;
  total_value: string | number;
  category: string;
  card_id: number;
  day_of_month: number;
  active: boolean;
  is_planned?: boolean;
}
