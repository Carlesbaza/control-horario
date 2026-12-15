// start_date/end_date son columnas "date" (sin hora ni zona horaria): al
// venir como "YYYY-MM-DD", `new Date(...)` las interpreta como medianoche
// UTC. Si se opera con métodos en hora local (getDay/setDate) en un huso
// horario por detrás de UTC, el día se desplaza hacia atrás. Usamos los
// métodos *UTC* en todo el cálculo para tratarlas como lo que son: fechas
// de calendario, no instantes.
export function diasLaborables(fechaInicio, fechaFin) {
  if (!fechaInicio || !fechaFin) return 0;

  const inicio = new Date(fechaInicio);
  const fin = new Date(fechaFin);
  if (fin < inicio) return 0;

  let dias = 0;
  const cursor = new Date(inicio);
  while (cursor <= fin) {
    const diaSemana = cursor.getUTCDay();
    if (diaSemana !== 0 && diaSemana !== 6) dias++;
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return dias;
}

// Formatea una fecha de calendario (date-only) sin que el huso horario
// local del navegador la desplace un día.
export function formatearFechaCalendario(fecha, locale = "es-ES") {
  return new Date(fecha).toLocaleDateString(locale, { timeZone: "UTC" });
}

// Los textos visibles de tipos y estados están en lib/translations.js
// (absenceTypes.* y absenceStatus.*).
export const TIPOS_AUSENCIA = ["vacaciones", "baja_medica", "asuntos_propios", "otro"];

export const EMOJI_ESTADO = {
  pending: "🕓",
  approved: "✅",
  rejected: "❌",
};
