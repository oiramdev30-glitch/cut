import { z } from "zod";

import { assertValidDatabaseUrl } from "../db/connection-options";

const envSchema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z.string().url(),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().min(20),
});

const parsed = envSchema.safeParse({
  NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
  NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
});

if (!parsed.success) {
  throw new Error(
    "Configuración inválida: revisa NEXT_PUBLIC_SUPABASE_URL y NEXT_PUBLIC_SUPABASE_ANON_KEY en .env.local"
  );
}

const isServerRuntime = typeof window === "undefined";
const isBuildPhase = process.env.NEXT_PHASE === "phase-production-build";
const isEdgeRuntime = process.env.NEXT_RUNTIME === "edge";

if (isServerRuntime && !isBuildPhase && !isEdgeRuntime) {
  assertValidDatabaseUrl(process.env.DATABASE_URL);
}

export const env = parsed.data;
