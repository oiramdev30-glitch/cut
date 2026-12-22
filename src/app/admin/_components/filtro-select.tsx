"use client";

import { useState } from "react";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

/** Radix Select no admite valores vacíos; este centinela es "sin filtro". */
const SIN_FILTRO = "__todos";

export interface FiltroSelectProps {
  name: string;
  ariaLabel: string;
  /** Valor inicial desde la URL; "" significa sin filtro aplicado. */
  defaultValue: string;
  todosLabel: string;
  options: readonly { value: string; label: string }[];
}

/**
 * Select cliente para el formulario GET de filtros de `/admin`: el campo
 * viaja con su `name` (Select de Radix) y el servidor interpreta el
 * centinela como "sin filtro".
 */
export function FiltroSelect({
  name,
  ariaLabel,
  defaultValue,
  todosLabel,
  options,
}: FiltroSelectProps) {
  const [valor, setValor] = useState(defaultValue || SIN_FILTRO);

  return (
    <Select name={name} value={valor} onValueChange={setValor}>
      <SelectTrigger aria-label={ariaLabel} className="bg-secondary">
        <SelectValue placeholder={todosLabel} />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={SIN_FILTRO}>{todosLabel}</SelectItem>
        {options.map((opcion) => (
          <SelectItem key={opcion.value} value={opcion.value}>
            {opcion.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
