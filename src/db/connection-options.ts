export function usesTransactionPooler(databaseUrl: string): boolean {
  try {
    return new URL(databaseUrl).port === "6543";
  } catch {
    return false;
  }
}
