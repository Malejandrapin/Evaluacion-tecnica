const OFFSET_BOGOTA_MS = -5 * 60 * 60 * 1000;

/** Busca una cabecera sin distinguir mayúsculas; devuelve null si falta o está vacía. */
export function obtenerCabecera(
  cabeceras: Readonly<Record<string, string | undefined>>,
  nombre: string,
): string | null {
  const buscado = nombre.toLowerCase();
  for (const [clave, valor] of Object.entries(cabeceras)) {
    if (
      clave.toLowerCase() === buscado &&
      valor !== undefined &&
      valor.trim() !== ''
    ) {
      return valor;
    }
  }
  return null;
}

/** Formatea un instante como ISO 8601 con offset fijo -05:00 (America/Bogota). */
export function aIsoBogota(fecha: Date): string {
  return new Date(fecha.getTime() + OFFSET_BOGOTA_MS).toISOString().replace('Z', '-05:00');
}
