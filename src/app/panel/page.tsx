import { redirect } from "next/navigation";

export const instant = false;

interface PageProps {
  searchParams: Promise<{ creada?: string | string[] }>;
}

export default async function PanelPage({ searchParams }: PageProps) {
  const params = await searchParams;
  const creada = Array.isArray(params.creada)
    ? params.creada[0]
    : params.creada;

  redirect(
    creada
      ? `/panel/agenda?creada=${encodeURIComponent(creada)}`
      : "/panel/agenda"
  );
}
