import type { Metadata } from "next";
import { Suspense } from "react";

import { PublicShell } from "@/app/_components/public-shell";
import { Skeleton } from "@/app/_components/skeleton";

import { LoginForm } from "./login-form";

export const metadata: Metadata = {
  title: "Iniciar sesión",
  description: "Entra al panel de tu barbería.",
};

interface PageProps {
  searchParams: Promise<{ next?: string | string[] }>;
}

function LoginSkeleton() {
  return (
    <div className="space-y-4" aria-hidden="true">
      <Skeleton className="h-11 w-full rounded-md" />
      <Skeleton className="h-11 w-full rounded-md" />
      <Skeleton className="h-12 w-full rounded-md" />
    </div>
  );
}

async function LoginContent({ searchParams }: PageProps) {
  const params = await searchParams;
  const next = Array.isArray(params.next) ? params.next[0] : params.next;

  return <LoginForm next={next ?? "/panel"} />;
}

export default function LoginPage({ searchParams }: PageProps) {
  return (
    <PublicShell>
      <main className="flex flex-1 flex-col justify-center gap-6 px-4 py-10">
        <header className="flex flex-col items-center gap-3 text-center">
          <div className="flex size-12 items-center justify-center rounded-full border border-border bg-card">
            <div
              className="flex h-6 w-2 flex-col overflow-hidden rounded-full"
              aria-hidden="true"
            >
              <div className="flex-1 bg-brand" />
              <div className="h-0.5 bg-foreground" />
              <div className="flex-1 bg-barber-red" />
            </div>
          </div>

          <div className="flex flex-col gap-1">
            <h1 className="text-xl font-semibold">Iniciar sesión</h1>
            <p className="text-[13px] text-muted-foreground">
              Ingresa a tu panel de barbería
            </p>
          </div>
        </header>

        <div className="rounded-lg border border-border bg-card p-4">
          <Suspense fallback={<LoginSkeleton />}>
            <LoginContent searchParams={searchParams} />
          </Suspense>
        </div>

        <p className="text-center text-[13px] text-muted-foreground">
          El acceso a la plataforma es exclusivo por invitación.
        </p>
      </main>
    </PublicShell>
  );
}
