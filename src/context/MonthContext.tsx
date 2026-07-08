import { createContext, useContext, useMemo, useState, type ReactNode } from "react";

function currentMonthYear(): string {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  return `${now.getFullYear()}-${month}`;
}

interface MonthContextValue {
  monthYear: string;
  setMonthYear: (value: string) => void;
}

const MonthContext = createContext<MonthContextValue | null>(null);

export function MonthProvider({ children }: { children: ReactNode }) {
  const [monthYear, setMonthYear] = useState(currentMonthYear);
  const value = useMemo(() => ({ monthYear, setMonthYear }), [monthYear]);
  return <MonthContext.Provider value={value}>{children}</MonthContext.Provider>;
}

export function useMonthYear() {
  const context = useContext(MonthContext);
  if (!context) {
    throw new Error("useMonthYear deve ser usado dentro de MonthProvider");
  }
  return context;
}
