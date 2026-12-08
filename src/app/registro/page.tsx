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

export const metadata: Metadata = {
  title: "Crear cuenta",
  description: "El acceso a la plataforma es por invitación.",
};

export default function RegistroPage() {
  return (
    <main className="flex min-h-dvh items-center justify-center bg-muted/30 px-4 py-12">
      <div className="w-full max-w-md space-y-4">
        <div className="space-y-2 text-center">
          <h1 className="text-3xl font-semibold tracking-tight">
            El acceso es por invitación
          </h1>
          <p className="text-sm text-muted-foreground">
            Para crear tu cuenta necesitas un enlace de invitación válido.
          </p>
        </div>
        <Card>
          <CardHeader>
            <CardTitle>Invitación requerida</CardTitle>
            <CardDescription>
              Pide a quien te invitó que te comparta su enlace. Si ya tienes
              cuenta, puedes iniciar sesión.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button asChild variant="outline" className="w-full">
              <Link href="/login">Iniciar sesión</Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
