export function iniciales(nombre: string): string {
  const palabras = nombre
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2);

  if (palabras.length === 0) {
    return "B";
  }

  return palabras.map((palabra) => palabra[0]?.toUpperCase() ?? "").join("");
}
