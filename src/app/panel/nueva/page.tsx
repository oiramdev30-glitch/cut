import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { getSessionContext, getSessionUser } from "@/server/session";

import { cerrarSesionAction } from "../actions";
import { NuevaBarberiaForm } from "./nueva-barberia-form";

export const metadata: Metadata = {
  title: "Crear barbería",
  description: "Registra tu barbería para empezar a recibir reservas.",
};

function NuevaBarberiaSkeleton() {
  return (
    <div className="space-y-5" aria-hidden="true">
      {[0, 1, 2, 3].map((item) => (
        <div key={item} className="space-y-2">
          <div className="h-4 w-32 animate-pulse rounded bg-muted" />
          <div className="h-9 w-full animate-pulse rounded-md bg-muted" />
        </div>
      ))}
      <div className="h-9 w-full animate-pulse rounded-md bg-muted" />
    </div>
  );
}

async function NuevaBarberiaContent() {
  await connection();

  const usuario = await getSessionUser();
  if (!usuario) {
    redirect("/login?next=/panel/nueva");
  }

  const context = await getSessionContext();
  if (context) {
    redirect("/panel");
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-sm text-muted-foreground">Hola, {usuario.nombre}</p>
          <h1 className="text-2xl font-semibold tracking-tight">
            Crea tu barbería
          </h1>
        </div>
        <form action={cerrarSesionAction}>
          <Button type="submit" variant="outline" size="sm">
            Salir
          </Button>
        </form>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Datos de la barbería</CardTitle>
          <CardDescription>
            Este enlace será el que compartas con tus clientes.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <NuevaBarberiaForm />
        </CardContent>
      </Card>
    </div>
  );
}

export default function NuevaBarberiaPage() {
  return (
    <main className="min-h-dvh bg-muted/30 px-4 py-8 sm:py-12">
      <div className="mx-auto w-full max-w-lg">
        <Suspense fallback={<NuevaBarberiaSkeleton />}>
          <NuevaBarberiaContent />
        </Suspense>
      </div>
    </main>
  );
}
