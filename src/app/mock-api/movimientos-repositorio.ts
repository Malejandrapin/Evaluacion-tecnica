import type { Movimiento } from '../features/movimientos/domain/movimiento';

export interface CriteriosConsulta {
  /** AAAA-MM-DD, incluido. */
  readonly desde: string;
  /** AAAA-MM-DD, incluido. */
  readonly hasta: string;
  readonly texto: string | null;
  /** Cursor opaco; null o inválido equivale a la primera página. */
  readonly cursor: string | null;
  readonly limite: number;
}

export interface ResultadoRepositorio {
  readonly movimientos: readonly Movimiento[];
  readonly siguienteCursor: string | null;
  /** Número exacto de coincidencias (S4). */
  readonly total: number;
}

const MAX_CONSULTAS_MEMORIZADAS = 4;
const coincidenciasPorConjunto = new WeakMap<
  readonly Movimiento[],
  Map<string, readonly Movimiento[]>
>();

let promesaMovimientos: Promise<readonly Movimiento[]> | null = null;

/** Carga diferida y memorizada de los 50.000 movimientos (R12.1). */
export function obtenerMovimientos(): Promise<readonly Movimiento[]> {
  promesaMovimientos ??= import('./generador/generar-movimientos').then((m) =>
    m.generarMovimientos(),
  );
  return promesaMovimientos;
}

/** Cursor `{"p": N}` en base64url sin relleno (S5). */
export function codificarCursor(pagina: number): string {
  return btoa(JSON.stringify({ p: pagina }))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

export function decodificarCursor(cursor: string): number | null {
  try {
    const base64 = cursor.replace(/-/g, '+').replace(/_/g, '/');
    const relleno = base64 + '='.repeat((4 - (base64.length % 4)) % 4);
    const valor: unknown = JSON.parse(atob(relleno));
    if (typeof valor !== 'object' || valor === null) return null;
    const p = (valor as { p?: unknown }).p;
    return typeof p === 'number' && Number.isInteger(p) && p >= 1 ? p : null;
  } catch {
    return null;
  }
}

/** Filtra, ordena y pagina sin mutar el conjunto; conserva cuatro consultas recientes por dataset. */
export function consultar(
  todos: readonly Movimiento[],
  criterios: CriteriosConsulta,
): ResultadoRepositorio {
  const texto = criterios.texto?.toLowerCase() ?? null;
  const clave = JSON.stringify([criterios.desde, criterios.hasta, texto]);
  let consultas = coincidenciasPorConjunto.get(todos);
  if (consultas === undefined) {
    consultas = new Map<string, readonly Movimiento[]>();
    coincidenciasPorConjunto.set(todos, consultas);
  }

  let coincidentes = consultas.get(clave);
  if (coincidentes !== undefined) {
    consultas.delete(clave);
    consultas.set(clave, coincidentes);
  }
  if (coincidentes === undefined) {
    const ordenadas = todos
      .filter((m) => {
        const dia = m.fecha.slice(0, 10);
        if (dia < criterios.desde || dia > criterios.hasta) return false;
        if (texto === null) return true;
        return (
          m.referencia.toLowerCase().includes(texto) || m.descripcion.toLowerCase().includes(texto)
        );
      })
      .sort((a, b) =>
        a.fecha === b.fecha ? (a.id < b.id ? 1 : a.id > b.id ? -1 : 0) : a.fecha < b.fecha ? 1 : -1,
      );
    coincidentes = ordenadas;
    consultas.set(clave, coincidentes);
    if (consultas.size > MAX_CONSULTAS_MEMORIZADAS) {
      const claveMasAntigua = consultas.keys().next().value;
      if (claveMasAntigua !== undefined) consultas.delete(claveMasAntigua);
    }
  }

  const pagina = (criterios.cursor ? decodificarCursor(criterios.cursor) : null) ?? 1;
  const inicio = (pagina - 1) * criterios.limite;
  const fin = pagina * criterios.limite;
  return {
    movimientos: coincidentes.slice(inicio, fin),
    siguienteCursor: fin < coincidentes.length ? codificarCursor(pagina + 1) : null,
    total: coincidentes.length,
  };
}
