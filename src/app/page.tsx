import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export default function Home() {
  return (
    <main className="flex min-h-dvh items-center justify-center bg-muted/30 px-4 py-12">
      <div className="w-full max-w-md space-y-4">
        <div className="space-y-2 text-center">
          <h1 className="text-3xl font-semibold tracking-tight">
            Reservas de barbería
          </h1>
          <p className="text-sm text-muted-foreground">
            Agenda y cancela tu cita en línea.
          </p>
        </div>
        <Card>
          <CardHeader>
            <CardTitle>Abre el enlace de tu barbería</CardTitle>
            <CardDescription>
              Cada barbería tiene su propia página de reservas. Usa el enlace
              que te compartió para elegir servicio, barbero y horario.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">
              Si no tienes el enlace, contacta directamente a la barbería.
            </p>
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
