import { useState } from "react";

import { AppShell, type AppTab } from "@/components/layout/AppShell";
import { PageHeader } from "@/components/layout/PageHeader";
import { AuthProvider, useAuth } from "@/context/AuthContext";
import { CardsProvider } from "@/context/CardsContext";
import { MonthProvider } from "@/context/MonthContext";
import { UsersProvider } from "@/context/UsersContext";
import { BudgetsPage } from "@/pages/BudgetsPage";
import { CardsPage } from "@/pages/CardsPage";
import { DashboardPage } from "@/pages/DashboardPage";
import { LimitsPage } from "@/pages/LimitsPage";
import { LoginPage } from "@/pages/LoginPage";
import { MembersPage } from "@/pages/MembersPage";
import { TransactionsPage } from "@/pages/TransactionsPage";

const PAGE_TITLES: Record<AppTab, string> = {
  dashboard: "Dashboard",
  members: "Membros",
  cards: "Cartões",
  transactions: "Transações",
  budgets: "Contribuições",
  limits: "Limites",
};

function AppContent() {
  const [activeTab, setActiveTab] = useState<AppTab>("dashboard");

  return (
    <AppShell activeTab={activeTab} onTabChange={setActiveTab}>
      {activeTab !== "dashboard" && <PageHeader title={PAGE_TITLES[activeTab]} />}
      {activeTab === "dashboard" && <DashboardPage />}
      {activeTab === "members" && <MembersPage />}
      {activeTab === "cards" && <CardsPage />}
      {activeTab === "transactions" && <TransactionsPage />}
      {activeTab === "budgets" && <BudgetsPage />}
      {activeTab === "limits" && <LimitsPage />}
    </AppShell>
  );
}

function AuthGate() {
  const { loading, isAuthenticated } = useAuth();

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#eef1f6]">
        <p className="text-sm text-muted-foreground">Carregando...</p>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <LoginPage />;
  }

  return (
    <MonthProvider>
      <UsersProvider>
        <CardsProvider>
          <AppContent />
        </CardsProvider>
      </UsersProvider>
    </MonthProvider>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <AuthGate />
    </AuthProvider>
  );
}
