"use client";

import { animate, useReducedMotion } from "motion/react";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";

import { formatMxn } from "@/lib/format";

interface AnimatedNumberProps {
  value: number;
  format?: "number" | "mxn";
  className?: string;
  duration?: number;
}

function formatoPorDefecto(value: number): string {
  return value.toLocaleString("es-MX");
}

function formatear(value: number, format: "number" | "mxn"): string {
  return format === "mxn" ? formatMxn(value) : formatoPorDefecto(value);
}

const sinSuscripcion = () => () => {};

export function AnimatedNumber({
  value,
  format = "number",
  className,
  duration = 0.7,
}: AnimatedNumberProps) {
  const reduce = useReducedMotion();
  const montado = useSyncExternalStore(sinSuscripcion, () => true, () => false);
  const [animado, setAnimado] = useState(0);
  const actual = useRef(0);
  const display = montado && reduce ? value : animado;

  useEffect(() => {
    if (reduce) {
      actual.current = value;
      return;
    }

    const controls = animate(actual.current, value, {
      duration,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: (latest) => {
        actual.current = latest;
        setAnimado(latest);
      },
    });

    return () => controls.stop();
  }, [value, reduce, duration]);

  return (
    <span className={className}>
      <span aria-hidden="true">{formatear(Math.round(display), format)}</span>
      <span className="sr-only">{formatear(value, format)}</span>
    </span>
  );
}
