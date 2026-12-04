/**
 * Helper de aislamiento multi-tenant para consultas por barbería.
 * 
 * La idea es que todas las queries de negocio SIEMPRE filtren por barberiaId.
 * Este módulo proporciona una estructura y un ejemplo con servicios.
 * 
 * IMPORTANTE: En un entorno de producción, el barberiaId se obtendría
 * del contexto de autenticación/ sesión, no se hardcodea aquí.
 */

// Tipo para el identificador de barbería
export type BarberiaId = string;

// Estructura base para queries con filtro de barbería
export interface TenantQueryOptions {
  barberiaId: BarberiaId;
}

/**
 * Ejemplo de cómo una query function se vería con aislamiento por barbería.
 * Por ahora, solo la estructura y un ejemplo con servicios.
 * 
 * El patrón es: todas las condiciones incluyen AND barberiaId = ?.
 */
export const tenant = {
  /**
   * Ejemplo de query con filtro de barbería.
   * En un implementación real, esto recibiría una conexión de BD y
   * construiría la query con el barberiaId correspondiente.
   */
  getServicios: (options: TenantQueryOptions) => {
    // Ejemplo de condición SQL: AND barberia_id = options.barberiaId
    // En práctica, esto se buildería con tu ORM (Drizzle) así:
    // .where(eq(servicios.barberiaId, options.barberiaId))
    return {
      condition: "barberia_id = ?",
      value: options.barberiaId,
    };
  },
  
  /**
   * Obtiene el barberiaId desde el contexto de la request.
   * En Next.js, esto típicamente viene de la sesión del usuario
   * o del parámetro slug en la URL.
   */
  getBarberiaIdFromContext: (): BarberiaId => {
    // Esto será implementado en el Prompt siguiente con auth/ sesión
    // Por ahora retornamos un valor example
    return "example-barberia-id";
  },
};

/**
 * Obtiene el barberiaId actual desde el contexto.
 * Este helper deberá ser llamado en cada ruta/handler de negocio.
 */
export const getCurrentBarberiaId = (): BarberiaId => {
  return tenant.getBarberiaIdFromContext();
};

/**
 * Verifica que un recurso pertenezca a la barbería actual.
 * Retorna true si el recurso tiene el barberiaId correcto.
 */
export const verifyResourceBarberia = (
  resourceBarberiaId: BarberiaId,
  expectedBarberiaId: BarberiaId
): boolean => {
  return resourceBarberiaId === expectedBarberiaId;
};