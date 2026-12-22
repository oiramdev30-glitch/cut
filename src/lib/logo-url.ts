export const LOGOS_BUCKET = "logos";

export function esRutaLogoDeBarberia(
  path: string,
  barberiaId: string
): boolean {
  return path.startsWith(`${barberiaId}/`) && !path.includes("..");
}

export function logoPublicUrl(
  path: string | null | undefined,
  supabaseUrl: string | null | undefined = process.env
    .NEXT_PUBLIC_SUPABASE_URL
): string | null {
  if (!path || !supabaseUrl) {
    return null;
  }

  const base = supabaseUrl.replace(/\/+$/, "");
  const ruta = path
    .split("/")
    .filter(Boolean)
    .map((segmento) => encodeURIComponent(segmento))
    .join("/");

  return `${base}/storage/v1/object/public/${LOGOS_BUCKET}/${ruta}`;
}
