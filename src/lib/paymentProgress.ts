import type { PaymentChecklistStatus, TransactionDetail } from "@/types/dashboard";

export const EMPTY_CHECKLIST: PaymentChecklistStatus = {
  paid_card_ids: [],
  paid_transaction_ids: [],
};

export type TransactionPaymentStatus = "paid" | "pending" | "planned";

export interface PaymentProgress {
  paidCount: number;
  paidAmount: number;
  pendingCount: number;
  pendingAmount: number;
  plannedCount: number;
  plannedAmount: number;
  payableCount: number;
  payableAmount: number;
  progressPercent: number;
}

export function getTransactionPaymentStatus(
  tx: TransactionDetail,
  checklist: PaymentChecklistStatus,
): TransactionPaymentStatus {
  if (tx.is_planned) return "planned";

  const isPaid = tx.paid_from_family_pool
    ? checklist.paid_transaction_ids.includes(tx.id)
    : checklist.paid_card_ids.includes(tx.card_id);

  return isPaid ? "paid" : "pending";
}

export function computePaymentProgress(
  transactions: TransactionDetail[],
  checklist: PaymentChecklistStatus,
): PaymentProgress {
  const paidCards = new Set(checklist.paid_card_ids);
  const paidTransactions = new Set(checklist.paid_transaction_ids);

  const planned = transactions.filter((tx) => tx.is_planned);
  const payable = transactions.filter((tx) => !tx.is_planned);

  let paidCount = 0;
  let paidAmount = 0;
  let pendingCount = 0;
  let pendingAmount = 0;

  for (const tx of payable) {
    const isPaid = tx.paid_from_family_pool
      ? paidTransactions.has(tx.id)
      : paidCards.has(tx.card_id);

    if (isPaid) {
      paidCount += 1;
      paidAmount += tx.installment_amount;
    } else {
      pendingCount += 1;
      pendingAmount += tx.installment_amount;
    }
  }

  const plannedAmount = planned.reduce((acc, tx) => acc + tx.installment_amount, 0);
  const payableAmount = paidAmount + pendingAmount;
  const progressPercent = payable.length === 0 ? 100 : (paidCount / payable.length) * 100;

  return {
    paidCount,
    paidAmount,
    pendingCount,
    pendingAmount,
    plannedCount: planned.length,
    plannedAmount,
    payableCount: payable.length,
    payableAmount,
    progressPercent,
  };
}
