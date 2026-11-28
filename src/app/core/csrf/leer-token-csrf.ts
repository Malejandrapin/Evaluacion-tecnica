/**
 * Lee el token CSRF de `<meta name="csrf-token" content="...">`.
 * Devuelve `null` si la meta no existe o su contenido está vacío o solo tiene espacios.
 */
export function leerTokenCsrf(documento: Document): string | null {
  const meta = documento.querySelector('meta[name="csrf-token"]');
  const contenido = meta?.getAttribute('content') ?? null;
  if (contenido === null || contenido.trim() === '') {
    return null;
  }
  return contenido;
}
