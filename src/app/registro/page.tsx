import type { Metadata } from "next";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

import { RegistroForm } from "./registro-form";

export const metadata: Metadata = {
  title: "Crear cuenta",
  description: "Crea tu cuenta para administrar tu barber��a.",
};

export const instant = false;

interface PageProps {
  searchParams: Promise<{ next?: string | string[] }>;
}

export default async function RegistroPage({ searchParams }: PageProps) {
  const params = await searchParams;
  const next = Array.isArray(params.next) ? params.next[0] : params.next;

  return (
    <main className="flex min-h-dvh items-center justify-center bg-muted/30 px-4 py-12">
      <div className="w-full max-w-md space-y-4">
        <div className="space-y-2 text-center">
          <h1 className="text-3xl font-semibold tracking-tight">
            Crea tu cuenta
          </h1>
          <p className="text-sm text-muted-foreground">
            Después podrás registrar tu barbería.
          </p>
        </div>
        <Card>
          <CardHeader>
            <CardTitle>Registro</CardTitle>
            <CardDescription>
              Usa un correo y una contraseña de al menos 8 caracteres.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <RegistroForm next={next} />
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
