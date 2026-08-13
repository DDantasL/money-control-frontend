import { useEffect, useState } from "react";
import { Download } from "lucide-react";

import { MonthlyDashboardView } from "@/components/dashboard/MonthlyDashboard";
import { PageHeader } from "@/components/layout/PageHeader";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { ChoiceDialog } from "@/components/ui/choice-dialog";
import { useMonthYear } from "@/context/MonthContext";
import { api } from "@/lib/api";
import {
  exportDashboardReport,
  type DashboardExportFormat,
} from "@/lib/exportDashboardReport";
import type { MonthlyDashboard, PaymentChecklistStatus } from "@/types/dashboard";

export function DashboardPage() {
  const { monthYear } = useMonthYear();
  const [data, setData] = useState<MonthlyDashboard | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [exportOpen, setExportOpen] = useState(false);

  useEffect(() => {
    async function load() {
      setLoading(true);
      setError(null);
      try {
        setData(await api.getDashboard(monthYear));
      } catch (err) {
        setData(null);
        setError(err instanceof Error ? err.message : "Erro ao carregar dashboard");
      } finally {
        setLoading(false);
      }
    }

    void load();
  }, [monthYear]);

  function handleChecklistChange(next: PaymentChecklistStatus) {
    setData((current) => (current ? { ...current, payment_checklist: next } : current));
  }

  function handleExport(format: DashboardExportFormat) {
    if (!data) return;
    exportDashboardReport(data, format);
    setExportOpen(false);
  }

  const exportButton = (
    <Button
      type="button"
      variant="outline"
      className="w-full gap-2 sm:w-auto"
      disabled={!data}
      onClick={() => setExportOpen(true)}
    >
      <Download className="h-4 w-4" />
      Exportar relatório
    </Button>
  );

  return (
    <>
      <PageHeader title="Dashboard" actions={exportButton} />

      {loading && <p className="text-sm text-muted-foreground">Carregando dashboard...</p>}

      {error && (
        <Alert variant="error">
          {error}. Verifique se o backend está rodando e se o PostgreSQL está ativo.
        </Alert>
      )}

      {!loading && !error && !data && (
        <Alert variant="info">Nenhum dado disponível para este mês.</Alert>
      )}

      {data && <MonthlyDashboardView data={data} onChecklistChange={handleChecklistChange} />}

      <ChoiceDialog<DashboardExportFormat>
        open={exportOpen}
        title="Exportar relatório"
        description="Escolha o formato do relatório deste mês."
        options={[
          {
            value: "pdf",
            label: "PDF",
            description: "Abre o relatório formatado para imprimir ou salvar como PDF.",
          },
          {
            value: "csv",
            label: "Planilha CSV",
            description: "Baixa os dados do mês para abrir no Excel ou Google Sheets.",
          },
        ]}
        onChoose={handleExport}
        onCancel={() => setExportOpen(false)}
      />
    </>
  );
}
