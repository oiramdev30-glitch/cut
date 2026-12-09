const LOCAL_DATABASE_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"]);

export function isLocalDatabaseHost(hostname: string): boolean {
  return LOCAL_DATABASE_HOSTS.has(hostname.toLowerCase());
}

export function isLocalDatabaseUrl(databaseUrl: string): boolean {
  try {
    return isLocalDatabaseHost(new URL(databaseUrl).hostname);
  } catch {
    return false;
  }
}

export function usesTransactionPooler(databaseUrl: string): boolean {
  try {
    return new URL(databaseUrl).port === "6543";
  } catch {
    return false;
  }
}
