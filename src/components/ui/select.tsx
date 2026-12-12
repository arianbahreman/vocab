"use client";

import * as SelectPrimitive from "@radix-ui/react-select";
import type { ComponentPropsWithoutRef } from "react";

const withClass = (base: string, className?: string) => [base, className].filter(Boolean).join(" ");

export const Select = SelectPrimitive.Root;
export const SelectValue = SelectPrimitive.Value;
export const SelectIcon = SelectPrimitive.Icon;
export const SelectPortal = SelectPrimitive.Portal;
export const SelectViewport = SelectPrimitive.Viewport;
export const SelectItemText = SelectPrimitive.ItemText;
export const SelectItemIndicator = SelectPrimitive.ItemIndicator;

export function SelectTrigger({ className, ...props }: ComponentPropsWithoutRef<typeof SelectPrimitive.Trigger>) {
  return <SelectPrimitive.Trigger className={withClass("ui-select-trigger", className)} {...props} />;
}

export function SelectContent({ className, ...props }: ComponentPropsWithoutRef<typeof SelectPrimitive.Content>) {
  return <SelectPrimitive.Content className={withClass("ui-select-content", className)} {...props} />;
}

export function SelectItem({ className, ...props }: ComponentPropsWithoutRef<typeof SelectPrimitive.Item>) {
  return <SelectPrimitive.Item className={withClass("ui-select-item", className)} {...props} />;
}
