import type { Metadata } from "next";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { getInvitacionPorToken } from "@/server/actions/invitaciones";
import { getDatabase } from "@/server/db";
import { getSessionUser } from "@/server/session";

import { AceptarForm } from "./aceptar-form";

export const metadata: Metadata = {
  title: "Invitación",
  description: "Acepta la invitación para unirte a una barbería.",
  robots: { index: false, follow: false },
};

export const instant = false;

interface PageProps {
  params: Promise<{ token: string }>;
}

export default async function InvitacionPage({ params }: PageProps) {
  const { token } = await params;
  const database = getDatabase();
  const invitacion = await getInvitacionPorToken(token, database);
  const usuario = await getSessionUser();
  const next = `/invitacion/${token}`;

  return (
    <main className="flex min-h-dvh items-center justify-center bg-muted/30 px-4 py-12">
      <div className="w-full max-w-md space-y-4">
        <div className="space-y-2 text-center">
          <h1 className="text-3xl font-semibold tracking-tight">
            Invitación de barbero
          </h1>
          <p className="text-sm text-muted-foreground">
            Únete al equipo y administra tu agenda.
          </p>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>
              {invitacion ? invitacion.barberiaNombre : "Invitación no válida"}
            </CardTitle>
            <CardDescription>
              {invitacion
                ? `Te invitaron como ${invitacion.barberoNombre}.`
                : "El enlace expiró, ya se usó o fue revocado. Pide uno nuevo al dueño."}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {invitacion ? (
              usuario ? (
                <>
                  <p className="text-sm text-muted-foreground">
                    Sesión iniciada como {usuario.email}.
                  </p>
                  <AceptarForm token={token} />
                </>
              ) : (
                <div className="space-y-3">
                  <p className="text-sm text-muted-foreground">
                    Inicia sesión o crea una cuenta para aceptar la invitación.
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <Button asChild>
                      <Link
                        href={`/login?next=${encodeURIComponent(next)}`}
                      >
                        Iniciar sesión
                      </Link>
                    </Button>
                    <Button asChild variant="outline">
                      <Link
                        href={`/registro?next=${encodeURIComponent(next)}`}
                      >
                        Crear cuenta
                      </Link>
                    </Button>
                  </div>
                </div>
              )
            ) : (
              <Button asChild variant="outline">
                <Link href="/login">Ir a iniciar sesión</Link>
              </Button>
            )}
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
