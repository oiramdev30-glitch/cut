import "server-only";

import { createClient } from "@supabase/supabase-js";
import { z } from "zod";

import { env } from "@/config/env";
import { LOGOS_BUCKET } from "@/lib/logo-url";

import type { StorageLogo } from "./actions/marca";

const storageEnvSchema = z.object({
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(20),
});

export function crearStorageLogo(): StorageLogo | null {
  const parsed = storageEnvSchema.safeParse({
    SUPABASE_SERVICE_ROLE_KEY: process.env.SUPABASE_SERVICE_ROLE_KEY,
  });

  if (!parsed.success) {
    return null;
  }

  const supabase = createClient(
    env.NEXT_PUBLIC_SUPABASE_URL,
    parsed.data.SUPABASE_SERVICE_ROLE_KEY,
    {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    }
  );

  return {
    async upload(path, bytes, contentType) {
      const { error } = await supabase.storage
        .from(LOGOS_BUCKET)
        .upload(path, bytes, { contentType, upsert: false });

      return { ok: !error };
    },
    async remove(path) {
      const { error } = await supabase.storage
        .from(LOGOS_BUCKET)
        .remove([path]);

      return { ok: !error };
    },
  };
}
