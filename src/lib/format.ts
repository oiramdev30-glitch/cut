const mxnFormatter = new Intl.NumberFormat("es-MX", {
  style: "currency",
  currency: "MXN",
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

export function formatMxn(centavos: number): string {
  if (!Number.isFinite(centavos)) {
    return mxnFormatter.format(0);
  }

  return mxnFormatter.format(centavos / 100);
}
