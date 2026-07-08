import { useEffect, useState } from "react";

import { MonthlyDashboardView } from "@/components/dashboard/MonthlyDashboard";
import { Alert } from "@/components/ui/alert";
import { useMonthYear } from "@/context/MonthContext";
import { api } from "@/lib/api";
import type { MonthlyDashboard } from "@/types/dashboard";

export function DashboardPage() {
  const { monthYear } = useMonthYear();
  const [data, setData] = useState<MonthlyDashboard | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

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

  if (loading) {
    return <p className="text-sm text-muted-foreground">Carregando dashboard...</p>;
  }

  if (error) {
    return (
      <Alert variant="error">
        {error}. Verifique se o backend está rodando e se o PostgreSQL está ativo.
      </Alert>
    );
  }

  if (!data) {
    return <Alert variant="info">Nenhum dado disponível para este mês.</Alert>;
  }

  return <MonthlyDashboardView data={data} />;
}
