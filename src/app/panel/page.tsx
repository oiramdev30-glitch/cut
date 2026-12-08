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
import { esAdminPlataforma } from "@/server/admin";
import { getDatabase } from "@/server/db";
import { getSessionContext, getSessionUser } from "@/server/session";

import { cerrarSesionAction } from "./actions";

export const metadata: Metadata = {
  title: "Panel",
  description: "Administra tu barbería.",
};

function PanelSkeleton() {
  return (
    <div
      className="h-48 w-full animate-pulse rounded-xl border bg-card"
      aria-hidden="true"
    />
  );
}

async function PanelContent() {
  await connection();

  const usuario = await getSessionUser();
  if (!usuario) {
    redirect("/login?next=/panel");
  }

  const context = await getSessionContext();
  if (context) {
    redirect("/panel/agenda");
  }

  if (await esAdminPlataforma(usuario.id, getDatabase())) {
    redirect("/admin");
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Tu cuenta aún no tiene una barbería asignada</CardTitle>
        <CardDescription>
          Contacta a quien te invitó para que te envíe un enlace de acceso.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form action={cerrarSesionAction}>
          <Button type="submit" variant="outline">
            Cerrar sesión
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}

export default function PanelPage() {
  return (
    <main className="flex min-h-dvh items-center justify-center bg-muted/30 px-4 py-12">
      <div className="w-full max-w-md">
        <Suspense fallback={<PanelSkeleton />}>
          <PanelContent />
        </Suspense>
      </div>
    </main>
  );
}
