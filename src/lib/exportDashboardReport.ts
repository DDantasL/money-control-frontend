import { computePaymentProgress, EMPTY_CHECKLIST, getTransactionPaymentStatus } from "@/lib/paymentProgress";
import { formatCurrency, formatMonthYear } from "@/lib/utils";
import type { LimitAlertLevel, MonthlyDashboard, TransactionDetail } from "@/types/dashboard";

const ALERT_LABELS: Record<LimitAlertLevel, string> = {
  ok: "Dentro do limite",
  warning: "Atenção (80%+)",
  exceeded: "Limite ultrapassado",
};

const PAYMENT_STATUS_LABELS = {
  paid: "Pago",
  pending: "Pendente",
  planned: "Previsto",
} as const;

export type DashboardExportFormat = "pdf" | "csv";

function capitalize(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

function periodLabel(monthYear: string): string {
  return capitalize(formatMonthYear(monthYear));
}

function reportBasename(monthYear: string): string {
  return `relatorio-dashboard-${monthYear}`;
}

function formatPercent(value: number): string {
  return `${value.toFixed(1).replace(".", ",")}%`;
}

function formatCsvNumber(value: number): string {
  return value.toFixed(2).replace(".", ",");
}

function formatDate(value: string): string {
  const [year, month, day] = value.split("-");
  if (!year || !month || !day) return value;
  return `${day}/${month}/${year}`;
}

function formatGeneratedAt(): string {
  return new Date().toLocaleString("pt-BR");
}

function installmentLabel(tx: TransactionDetail): string {
  return tx.total_installments > 1
    ? `${tx.current_installment}/${tx.total_installments}`
    : "À vista";
}

function splitLabel(tx: TransactionDetail): string {
  if (tx.paid_from_family_pool) return "Família";
  if (tx.splits.length === 1 && tx.splits[0].user_name === "Família") return "Família";
  return tx.splits
    .map((split) => `${split.user_name}: ${formatCurrency(split.split_value)}`)
    .join("; ");
}

function cardGroupLabel(tx: TransactionDetail): string {
  return `${tx.paid_by_user_name} — ${tx.card_name}`;
}

function groupTransactionsByCard(transactions: TransactionDetail[]): [string, TransactionDetail[]][] {
  const groups = new Map<string, TransactionDetail[]>();
  for (const tx of transactions) {
    const key = cardGroupLabel(tx);
    const list = groups.get(key) ?? [];
    list.push(tx);
    groups.set(key, list);
  }
  return Array.from(groups.entries());
}

function downloadFile(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1_000);
}

function csvCell(value: string | number): string {
  const text = String(value);
  if (/[;"\n\r]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

function csvRow(cells: Array<string | number>): string {
  return cells.map(csvCell).join(";");
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function kpiRow(label: string, value: string, hint?: string): string {
  return `
    <div class="kpi">
      <p class="kpi-label">${escapeHtml(label)}</p>
      <p class="kpi-value">${escapeHtml(value)}</p>
      ${hint ? `<p class="kpi-hint">${escapeHtml(hint)}</p>` : ""}
    </div>
  `;
}

function buildCsv(data: MonthlyDashboard): string {
  const checklist = data.payment_checklist ?? EMPTY_CHECKLIST;
  const progress = computePaymentProgress(data.transaction_details ?? [], checklist);
  const cashDifference = data.total_contributions - data.total_spent;
  const lines: string[] = [
    csvRow(["Relatório do dashboard — Money Control"]),
    csvRow(["Período", periodLabel(data.month_year)]),
    csvRow(["Gerado em", formatGeneratedAt()]),
    "",
    csvRow(["Resumo"]),
    csvRow(["Indicador", "Valor"]),
    csvRow(["Renda familiar", formatCsvNumber(data.total_contributions)]),
    csvRow(["Gasto via Família", formatCsvNumber(data.family_pool_spent)]),
    csvRow(["Cartão pessoal", formatCsvNumber(data.personal_card_spent)]),
    csvRow(["Gastos totais", formatCsvNumber(data.total_spent)]),
    csvRow(["Resto da renda familiar", formatCsvNumber(data.family_pool_balance)]),
    csvRow(["Diferença caixa vs gastos", formatCsvNumber(cashDifference)]),
    csvRow(["Já pago", formatCsvNumber(progress.paidAmount)]),
    csvRow(["Falta pagar", formatCsvNumber(progress.pendingAmount)]),
    csvRow(["Itens pagos", `${progress.paidCount}/${progress.payableCount}`]),
    csvRow(["Progresso dos pagamentos", formatPercent(progress.progressPercent)]),
    "",
    csvRow(["Gastos por categoria"]),
    csvRow(["Categoria", "Total", "Percentual"]),
  ];

  for (const item of data.spending_by_category) {
    lines.push(csvRow([item.category, formatCsvNumber(item.total), formatPercent(item.percentage)]));
  }
  if (data.spending_by_category.length === 0) {
    lines.push(csvRow(["Nenhum gasto por categoria"]));
  }

  lines.push("", csvRow(["Gastos por cartão"]), csvRow(["Cartão", "Titular", "Total", "Percentual", "Lançamentos"]));
  for (const item of data.spending_by_card) {
    lines.push(
      csvRow([
        item.card_name,
        item.user_name,
        formatCsvNumber(item.total),
        formatPercent(item.percentage),
        item.transaction_count,
      ]),
    );
  }
  if (data.spending_by_card.length === 0) {
    lines.push(csvRow(["Nenhum gasto por cartão"]));
  }

  lines.push("", csvRow(["Limites de atenção"]), csvRow(["Categoria", "Gasto", "Limite", "Percentual", "Alerta"]));
  for (const item of data.limit_progress) {
    lines.push(
      csvRow([
        item.category ?? "Limite global",
        formatCsvNumber(item.spent),
        formatCsvNumber(item.limit_value),
        formatPercent(item.percentage),
        ALERT_LABELS[item.alert_level],
      ]),
    );
  }
  if (data.limit_progress.length === 0) {
    lines.push(csvRow(["Nenhum limite cadastrado"]));
  }

  lines.push(
    "",
    csvRow(["Balanço por membro"]),
    csvRow(["Membro", "Contribuição", "Adiantou", "Gastos", "Saldo"]),
  );
  for (const member of data.member_balances) {
    lines.push(
      csvRow([
        member.user_name,
        formatCsvNumber(member.actual_contribution),
        formatCsvNumber(member.card_spent_for_others),
        formatCsvNumber(member.individual_expenses),
        formatCsvNumber(member.balance),
      ]),
    );
  }
  if (data.member_balances.length === 0) {
    lines.push(csvRow(["Nenhum membro cadastrado"]));
  }

  lines.push("", csvRow(["Quem deve quem"]), csvRow(["De", "Para", "Valor"]));
  for (const transfer of data.transfer_suggestions) {
    lines.push(
      csvRow([transfer.from_user_name, transfer.to_user_name, formatCsvNumber(transfer.amount)]),
    );
  }
  if (data.transfer_suggestions.length === 0) {
    lines.push(csvRow(["Nenhuma transferência necessária"]));
  }

  lines.push(
    "",
    csvRow(["Lançamentos detalhados"]),
    csvRow(["Data", "Descrição", "Categoria", "Cartão", "Parcela", "Valor do mês", "Quem deve", "Status"]),
  );
  for (const tx of data.transaction_details ?? []) {
    lines.push(
      csvRow([
        formatDate(tx.transaction_date),
        tx.description,
        tx.category,
        cardGroupLabel(tx),
        installmentLabel(tx),
        formatCsvNumber(tx.installment_amount),
        splitLabel(tx),
        PAYMENT_STATUS_LABELS[getTransactionPaymentStatus(tx, checklist)],
      ]),
    );
  }
  if ((data.transaction_details ?? []).length === 0) {
    lines.push(csvRow(["Nenhum lançamento neste mês"]));
  }

  return `\uFEFF${lines.join("\n")}\n`;
}

function buildReportHtml(data: MonthlyDashboard): string {
  const checklist = data.payment_checklist ?? EMPTY_CHECKLIST;
  const transactions = data.transaction_details ?? [];
  const progress = computePaymentProgress(transactions, checklist);
  const cashDifference = data.total_contributions - data.total_spent;
  const period = periodLabel(data.month_year);
  const grouped = groupTransactionsByCard(transactions);

  const categoryRows =
    data.spending_by_category.length === 0
      ? `<tr><td colspan="3" class="empty">Nenhum gasto por categoria neste mês.</td></tr>`
      : data.spending_by_category
          .map(
            (item) => `
              <tr>
                <td>${escapeHtml(item.category)}</td>
                <td class="num">${escapeHtml(formatCurrency(item.total))}</td>
                <td class="num">${escapeHtml(formatPercent(item.percentage))}</td>
              </tr>
            `,
          )
          .join("");

  const cardRows =
    data.spending_by_card.length === 0
      ? `<tr><td colspan="4" class="empty">Nenhum gasto por cartão neste mês.</td></tr>`
      : data.spending_by_card
          .map(
            (item) => `
              <tr>
                <td>${escapeHtml(item.card_name)}</td>
                <td>${escapeHtml(item.user_name)}</td>
                <td class="num">${escapeHtml(formatCurrency(item.total))}</td>
                <td class="num">${escapeHtml(formatPercent(item.percentage))}</td>
              </tr>
            `,
          )
          .join("");

  const limitRows =
    data.limit_progress.length === 0
      ? `<tr><td colspan="4" class="empty">Nenhum limite cadastrado.</td></tr>`
      : data.limit_progress
          .map((item) => {
            const levelClass =
              item.alert_level === "exceeded"
                ? "badge-danger"
                : item.alert_level === "warning"
                  ? "badge-warning"
                  : "badge-ok";
            return `
              <tr>
                <td>${escapeHtml(item.category ?? "Limite global")}</td>
                <td class="num">${escapeHtml(formatCurrency(item.spent))} de ${escapeHtml(formatCurrency(item.limit_value))}</td>
                <td class="num">${escapeHtml(formatPercent(item.percentage))}</td>
                <td><span class="badge ${levelClass}">${escapeHtml(ALERT_LABELS[item.alert_level])}</span></td>
              </tr>
            `;
          })
          .join("");

  const memberRows =
    data.member_balances.length === 0
      ? `<tr><td colspan="4" class="empty">Nenhum membro cadastrado.</td></tr>`
      : data.member_balances
          .map(
            (member) => `
              <tr>
                <td>${escapeHtml(member.user_name)}</td>
                <td class="num">${escapeHtml(formatCurrency(member.actual_contribution))}</td>
                <td class="num">${escapeHtml(formatCurrency(member.card_spent_for_others))}</td>
                <td class="num">${escapeHtml(formatCurrency(member.individual_expenses))}</td>
              </tr>
            `,
          )
          .join("");

  const transferRows =
    data.transfer_suggestions.length === 0
      ? `<p class="empty-text">Nenhuma transferência necessária.</p>`
      : `<ul class="transfers">${data.transfer_suggestions
          .map(
            (transfer) => `
              <li>
                <strong>${escapeHtml(transfer.from_user_name)}</strong>
                deve pagar
                <strong>${escapeHtml(formatCurrency(transfer.amount))}</strong>
                para
                <strong>${escapeHtml(transfer.to_user_name)}</strong>
              </li>
            `,
          )
          .join("")}</ul>`;

  const transactionSections =
    grouped.length === 0
      ? `<p class="empty-text">Nenhum lançamento neste mês.</p>`
      : grouped
          .map(([cardLabel, items]) => {
            const cardTotal = items.reduce((acc, tx) => acc + tx.installment_amount, 0);
            const rows = items
              .map((tx) => {
                const status = getTransactionPaymentStatus(tx, checklist);
                const statusClass =
                  status === "paid" ? "badge-ok" : status === "planned" ? "badge-warning" : "badge-pending";
                return `
                  <tr>
                    <td>${escapeHtml(formatDate(tx.transaction_date))}</td>
                    <td>${escapeHtml(tx.description)}</td>
                    <td>${escapeHtml(tx.category)}</td>
                    <td class="center">${escapeHtml(installmentLabel(tx))}</td>
                    <td class="num">${escapeHtml(formatCurrency(tx.installment_amount))}</td>
                    <td>${escapeHtml(splitLabel(tx))}</td>
                    <td><span class="badge ${statusClass}">${escapeHtml(PAYMENT_STATUS_LABELS[status])}</span></td>
                  </tr>
                `;
              })
              .join("");

            return `
              <h3 class="card-group">${escapeHtml(cardLabel)}</h3>
              <table>
                <thead>
                  <tr>
                    <th>Data</th>
                    <th>Descrição</th>
                    <th>Categoria</th>
                    <th class="center">Parcela</th>
                    <th class="num">Valor mês</th>
                    <th>Quem deve</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>${rows}</tbody>
                <tfoot>
                  <tr>
                    <td colspan="4">Total do cartão</td>
                    <td class="num">${escapeHtml(formatCurrency(cardTotal))}</td>
                    <td colspan="2"></td>
                  </tr>
                </tfoot>
              </table>
            `;
          })
          .join("");

  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8" />
  <title>Relatório ${escapeHtml(period)} — Money Control</title>
  <style>
    :root { color-scheme: light; }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      color: #111827;
      font-family: Inter, ui-sans-serif, system-ui, -apple-system, Segoe UI, sans-serif;
      background: #fff;
    }
    .page { max-width: 960px; margin: 0 auto; padding: 28px 24px 48px; }
    .toolbar { display: flex; justify-content: flex-end; margin-bottom: 16px; }
    .toolbar button {
      border: 0;
      border-radius: 8px;
      background: #2563eb;
      color: #fff;
      font-weight: 600;
      padding: 10px 16px;
      cursor: pointer;
    }
    header.report-header {
      display: flex;
      justify-content: space-between;
      gap: 16px;
      border-bottom: 2px solid #2563eb;
      padding-bottom: 16px;
      margin-bottom: 24px;
    }
    .brand { font-size: 12px; font-weight: 700; letter-spacing: 0.04em; text-transform: uppercase; color: #2563eb; }
    h1 { margin: 4px 0 0; font-size: 26px; }
    .meta { text-align: right; color: #6b7280; font-size: 13px; }
    h2 { margin: 28px 0 10px; font-size: 16px; }
    h3.card-group { margin: 18px 0 8px; font-size: 13px; color: #2563eb; }
    .kpis, .balances { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; }
    .balances { grid-template-columns: 1fr 1fr; margin-top: 10px; }
    .kpi, .balance-box {
      border: 1px solid #e5e7eb;
      border-radius: 10px;
      padding: 12px;
      background: #f8fafc;
    }
    .kpi-label, .balance-box p:first-child { margin: 0; font-size: 11px; color: #6b7280; }
    .kpi-value, .balance-value { margin: 6px 0 0; font-size: 18px; font-weight: 700; }
    .kpi-hint { margin: 4px 0 0; font-size: 11px; color: #6b7280; }
    .positive { color: #059669; }
    .negative { color: #dc2626; }
    table { width: 100%; border-collapse: collapse; margin-top: 8px; font-size: 12px; }
    th, td { border-bottom: 1px solid #e5e7eb; padding: 8px 6px; text-align: left; vertical-align: top; }
    th { font-size: 11px; text-transform: uppercase; letter-spacing: 0.03em; color: #6b7280; }
    td.num, th.num { text-align: right; white-space: nowrap; }
    td.center, th.center { text-align: center; }
    tfoot td { font-weight: 700; border-bottom: 0; }
    .empty, .empty-text { color: #6b7280; font-size: 13px; }
    .badge {
      display: inline-block;
      border-radius: 999px;
      padding: 2px 8px;
      font-size: 11px;
      font-weight: 600;
    }
    .badge-ok { background: #d1fae5; color: #065f46; }
    .badge-warning { background: #fef3c7; color: #92400e; }
    .badge-pending { background: #ffedd5; color: #9a3412; }
    .badge-danger { background: #fee2e2; color: #991b1b; }
    .transfers { margin: 0; padding-left: 18px; }
    .transfers li { margin: 6px 0; }
    @media print {
      .toolbar { display: none; }
      .page { padding: 0; max-width: none; }
      @page { size: A4; margin: 12mm; }
    }
    @media (max-width: 720px) {
      .kpis, .balances { grid-template-columns: 1fr 1fr; }
    }
  </style>
</head>
<body>
  <div class="page">
    <div class="toolbar">
      <button type="button" onclick="window.print()">Imprimir / Salvar PDF</button>
    </div>
    <header class="report-header">
      <div>
        <p class="brand">Money Control</p>
        <h1>Relatório mensal</h1>
      </div>
      <div class="meta">
        <div><strong>${escapeHtml(period)}</strong></div>
        <div>Gerado em ${escapeHtml(formatGeneratedAt())}</div>
      </div>
    </header>

    <section>
      <h2>Resumo</h2>
      <div class="kpis">
        ${kpiRow("Renda familiar", formatCurrency(data.total_contributions), "Contribuições do mês")}
        ${kpiRow("Gasto via Família", formatCurrency(data.family_pool_spent), "Caixa coletivo")}
        ${kpiRow("Cartão pessoal", formatCurrency(data.personal_card_spent), "Além da contribuição")}
        ${kpiRow("Gastos totais", formatCurrency(data.total_spent), "Todos os lançamentos")}
        ${kpiRow("Já pago", formatCurrency(progress.paidAmount), `${progress.paidCount} de ${progress.payableCount} itens`)}
        ${kpiRow("Falta pagar", formatCurrency(progress.pendingAmount), progress.pendingCount === 0 ? "Nada pendente" : `${progress.pendingCount} item(ns) em aberto`)}
        ${kpiRow("Itens pagos", `${progress.paidCount}/${progress.payableCount}`, "Checklist do mês")}
        ${kpiRow("Progresso", formatPercent(progress.progressPercent), "Percentual do checklist concluído")}
      </div>
      <div class="balances">
        <div class="balance-box">
          <p>Resto da renda familiar</p>
          <p class="balance-value ${data.family_pool_balance >= 0 ? "positive" : "negative"}">${escapeHtml(formatCurrency(data.family_pool_balance))}</p>
          <p class="kpi-hint">Renda − Gasto via Família</p>
        </div>
        <div class="balance-box">
          <p>Diferença caixa vs gastos</p>
          <p class="balance-value ${cashDifference >= 0 ? "positive" : "negative"}">${escapeHtml(formatCurrency(cashDifference))}</p>
          <p class="kpi-hint">${cashDifference >= 0 ? "Mês dentro da renda" : "Gastos acima da renda"}</p>
        </div>
      </div>
    </section>

    <section>
      <h2>Gastos por categoria</h2>
      <table>
        <thead><tr><th>Categoria</th><th class="num">Total</th><th class="num">Percentual</th></tr></thead>
        <tbody>${categoryRows}</tbody>
      </table>
    </section>

    <section>
      <h2>Gastos por cartão</h2>
      <table>
        <thead><tr><th>Cartão</th><th>Titular</th><th class="num">Total</th><th class="num">Percentual</th></tr></thead>
        <tbody>${cardRows}</tbody>
      </table>
    </section>

    <section>
      <h2>Limites de atenção</h2>
      <table>
        <thead><tr><th>Categoria</th><th class="num">Uso</th><th class="num">Percentual</th><th>Alerta</th></tr></thead>
        <tbody>${limitRows}</tbody>
      </table>
    </section>

    <section>
      <h2>Balanço por membro</h2>
      <table>
        <thead>
          <tr>
            <th>Membro</th>
            <th class="num">Contribuição</th>
            <th class="num">Adiantou</th>
            <th class="num">Gastos</th>
          </tr>
        </thead>
        <tbody>${memberRows}</tbody>
      </table>
    </section>

    <section>
      <h2>Quem deve quem</h2>
      ${transferRows}
    </section>

    <section>
      <h2>Lançamentos detalhados</h2>
      ${transactionSections}
    </section>
  </div>
  <script>
    window.addEventListener("load", function () {
      window.focus();
      window.print();
    });
  </script>
</body>
</html>`;
}

export function exportDashboardCsv(data: MonthlyDashboard) {
  downloadFile(
    `${reportBasename(data.month_year)}.csv`,
    buildCsv(data),
    "text/csv;charset=utf-8",
  );
}

export function exportDashboardPdf(data: MonthlyDashboard) {
  const html = buildReportHtml(data);
  const blob = new Blob([html], { type: "text/html;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const printWindow = window.open(url, "_blank");

  if (!printWindow) {
    downloadFile(`${reportBasename(data.month_year)}.html`, html, "text/html;charset=utf-8");
    window.setTimeout(() => URL.revokeObjectURL(url), 1_000);
    return;
  }

  window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

export function exportDashboardReport(data: MonthlyDashboard, format: DashboardExportFormat) {
  if (format === "csv") {
    exportDashboardCsv(data);
    return;
  }
  exportDashboardPdf(data);
}
