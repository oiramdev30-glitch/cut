const wholePesosFormatter = new Intl.NumberFormat("es-MX", {
  style: "currency",
  currency: "MXN",
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});

const centavosFormatter = new Intl.NumberFormat("es-MX", {
  style: "currency",
  currency: "MXN",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function formatMxn(centavos: number): string {
  if (!Number.isFinite(centavos)) {
    return wholePesosFormatter.format(0);
  }

  const pesos = centavos / 100;
  const formatter =
    centavos % 100 === 0 ? wholePesosFormatter : centavosFormatter;

  return formatter.format(pesos);
}
