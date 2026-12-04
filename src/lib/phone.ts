export function normalizeMxPhone(input: string): string | null {
  // Quitar espacios y caracteres no numéricos (excepto + al inicio)
  const cleaned = input.replace(/\s/g, "").replace(/[^\d+]/g, "");

  // Normalizar: quitar prefijos y dejar solo los dígitos del número
  const digits = cleaned;

  // Caso 1: Ya tiene formato internacional +52
  if (digits.startsWith("+52")) {
    // +52 + 10 dígitos (LAD + número)
    // Ejemplo: +523312345678 -> válido
    if (digits.length === 13) {
      return digits;
    }
    // +521 + 10 dígitos (móviles con 1 después del país code)
    if (digits.length === 14 && digits.startsWith("+521")) {
      // El '1' después de +52 es para móviles, lo quitamos
      const innerDigits = digits.slice(4); // quita +521, deja los 10 dígitos
      return `+52${innerDigits}`;
    }
    return null;
  }

  // Caso 2: Formato nacional con 044 (larga distancia)
  if (digits.startsWith("044")) {
    // 0443312345678 -> +52 + 33 + 12345678 = +523312345678
    const innerDigits = digits.slice(3); // quita 044, deja 3312345678 (10 dígitos)
    return `+52${innerDigits}`;
  }

  // Caso 3: Formato con +52 sin el 1 de móvil
  if (digits.startsWith("52")) {
    // 52331234567 -> quitar 52, dejar 10 dígitos
    if (digits.length === 12) {
      return `+${digits}`;
    }
    return null;
  }

  // Caso 4: Formato sin prefijo (solo dígitos mexicanos: 33 1234 5678)
  if (!digits.startsWith("+") && !digits.startsWith("52")) {
    // 3312345678 (10 dígitos: LAD + número)
    // o 03312345678 (11 dígitos con cero inicial)
    if (digits.length === 10) {
      // Formato directo: LAD + número -> +52 + los 10 dígitos
      return `+52${digits}`;
    }
    if (digits.length === 11 && digits.startsWith("0")) {
      // Formato con cero inicial: 0 + LAD + número (8 dígitos)
      // Ejemplo: 03312345678 -> +52 33 1234 5678
      const innerDigits = digits.slice(1); // quita el 0 inicial, deja 3312345678 (10 dígitos)
      return `+52${innerDigits}`;
    }
    return null;
  }

  return null;
}