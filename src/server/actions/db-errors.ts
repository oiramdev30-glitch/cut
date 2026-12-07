function getRecord(value: unknown): Record<string, unknown> | null {
  if (typeof value !== "object" || value === null) {
    return null;
  }
  return value as Record<string, unknown>;
}

/**
 * Detecta la violación de la constraint `citas_sin_traslape` (23P01) en el
 * error de postgres-js, ya sea en el error o en su `cause`.
 */
export function isSlotTakenError(error: unknown): boolean {
  const cause = getRecord(error)?.cause;

  return [error, cause].some((candidate) => {
    const record = getRecord(candidate);
    return (
      record?.code === "23P01" &&
      record.constraint_name === "citas_sin_traslape"
    );
  });
}
