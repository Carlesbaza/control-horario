export function horasEntre(clockIn, clockOut) {
  if (!clockIn || !clockOut) return 0;
  return (new Date(clockOut) - new Date(clockIn)) / (1000 * 60 * 60);
}

// Fichajes reales (clock_in/clock_out) siempre se muestran en hora de
// España, sea cual sea el huso horario del dispositivo de quien los mire.
const ZONA_ESPANA = "Europe/Madrid";

export function formatearFecha(fecha) {
  if (!fecha) return "-";
  return new Date(fecha).toLocaleDateString("es-ES", { timeZone: ZONA_ESPANA });
}

export function formatearHora(fecha) {
  if (!fecha) return "-";
  return new Date(fecha).toLocaleTimeString("es-ES", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: ZONA_ESPANA,
  });
}

export function formatearFechaHora(fecha) {
  if (!fecha) return "-";
  return new Date(fecha).toLocaleString("es-ES", { timeZone: ZONA_ESPANA });
}
