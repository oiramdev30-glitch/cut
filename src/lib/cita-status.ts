export function citaEstadoLabel(estado: string | null): string {
  switch (estado) {
    case "confirmada":
      return "Confirmada";
    case "cancelada_cliente":
      return "Cancelada por ti";
    case "cancelada_negocio":
      return "Cancelada por la barbería";
    case "completada":
      return "Completada";
    case "no_asistio":
      return "No asistió";
    default:
      return "Sin estado";
  }
}
