import type { ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { CardDescription, CardTitle } from "@/components/ui/card";
import { Modal } from "@/components/ui/modal";

export interface ChoiceOption<T extends string = string> {
  value: T;
  label: string;
  description?: string;
  variant?: "default" | "outline" | "destructive";
}

interface ChoiceDialogProps<T extends string = string> {
  open: boolean;
  title: string;
  description?: ReactNode;
  options: ChoiceOption<T>[];
  cancelLabel?: string;
  loading?: boolean;
  onChoose: (value: T) => void;
  onCancel: () => void;
}

export function ChoiceDialog<T extends string = string>({
  open,
  title,
  description,
  options,
  cancelLabel = "Cancelar",
  loading = false,
  onChoose,
  onCancel,
}: ChoiceDialogProps<T>) {
  return (
    <Modal open={open} onClose={onCancel} closeOnBackdrop={!loading}>
      <CardTitle>{title}</CardTitle>
      {description && <CardDescription className="mt-2">{description}</CardDescription>}
      <div className="mt-6 space-y-2">
        {options.map((option) => (
          <Button
            key={option.value}
            type="button"
            variant={option.variant ?? "outline"}
            className="h-auto w-full justify-start whitespace-normal px-4 py-3 text-left"
            disabled={loading}
            onClick={() => onChoose(option.value)}
          >
            <span>
              <strong>{option.label}</strong>
              {option.description && (
                <span
                  className={
                    option.variant === "destructive"
                      ? "mt-1 block text-xs font-normal opacity-90"
                      : "mt-1 block text-xs font-normal text-muted-foreground"
                  }
                >
                  {option.description}
                </span>
              )}
            </span>
          </Button>
        ))}
        <Button type="button" variant="ghost" className="w-full" disabled={loading} onClick={onCancel}>
          {cancelLabel}
        </Button>
      </div>
    </Modal>
  );
}
