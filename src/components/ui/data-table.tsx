import type { HTMLAttributes, ReactNode, TdHTMLAttributes, ThHTMLAttributes } from "react";

import { cn } from "@/lib/utils";

interface DataTableProps {
  children: ReactNode;
  className?: string;
  minWidth?: string;
}

export function DataTable({ children, className, minWidth }: DataTableProps) {
  return (
    <div
      className={cn(
        "max-w-full overflow-x-auto rounded-lg border border-border/70 bg-card",
        className,
      )}
    >
      <table className={cn("w-full min-w-full border-collapse text-xs sm:text-sm", minWidth)}>
        {children}
      </table>
    </div>
  );
}

export function DataTableHeader({ children }: { children: ReactNode }) {
  return (
    <thead className="sticky top-0 z-10 bg-[#eef2f7] shadow-[inset_0_-1px_0_0_hsl(var(--border))]">
      {children}
    </thead>
  );
}

export function DataTableHeadRow({ children, className }: { children: ReactNode; className?: string }) {
  return <tr className={cn("text-left", className)}>{children}</tr>;
}

export function DataTableHead({
  children,
  className,
  ...props
}: ThHTMLAttributes<HTMLTableCellElement>) {
  return (
    <th
      className={cn(
        "whitespace-nowrap px-3 py-2.5 text-[10px] font-semibold uppercase tracking-[0.06em] text-muted-foreground sm:px-4 sm:py-3 sm:text-[11px]",
        "first:rounded-tl-[calc(var(--radius)-1px)] last:rounded-tr-[calc(var(--radius)-1px)]",
        className,
      )}
      {...props}
    >
      {children}
    </th>
  );
}

export function DataTableBody({ children, className }: { children: ReactNode; className?: string }) {
  return <tbody className={cn("divide-y divide-border/40", className)}>{children}</tbody>;
}

export function DataTableRow({
  children,
  className,
  ...props
}: HTMLAttributes<HTMLTableRowElement>) {
  return (
    <tr className={cn("transition-colors hover:bg-muted/20", className)} {...props}>
      {children}
    </tr>
  );
}

export function DataTableCell({
  children,
  className,
  ...props
}: TdHTMLAttributes<HTMLTableCellElement>) {
  return (
    <td className={cn("px-3 py-2.5 text-foreground sm:px-4", className)} {...props}>
      {children}
    </td>
  );
}

export function DataTableFoot({ children }: { children: ReactNode }) {
  return <tfoot>{children}</tfoot>;
}

export function DataTableFootRow({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <tr className={cn("border-t border-border/80 bg-muted/50 font-semibold text-foreground", className)}>
      {children}
    </tr>
  );
}

export function DataTableEmpty({ children, colSpan }: { children: ReactNode; colSpan: number }) {
  return (
    <DataTableRow>
      <DataTableCell colSpan={colSpan} className="py-6 text-center text-muted-foreground">
        {children}
      </DataTableCell>
    </DataTableRow>
  );
}
