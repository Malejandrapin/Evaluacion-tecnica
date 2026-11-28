/** Composición exacta del conjunto de movimientos (R2.1, R2.3, R2.4). */
export const TOTAL = 50000;
export const CREDITOS_APLICADOS = 42500;
export const DEBITOS_APLICADOS = 7000;
export const REVERSADOS = 500;
export const MOVIMIENTOS_DIA_15 = 4000;

export const DIAS = 20;
export const DIA_CONCENTRADO = 15;

/**
 * Cantidad de movimientos por día (índice 0 = día 1 ... índice 19 = día 20).
 * Día 15 = 4.000. Los otros 19 días suman 46.000: 18 con 2.421 y el día 20 con 2.422.
 */
export function movimientosPorDia(): number[] {
  const restante = TOTAL - MOVIMIENTOS_DIA_15;
  const otrosDias = DIAS - 1;
  const base = Math.floor(restante / otrosDias);
  const extra = restante - base * otrosDias;
  const cantidades: number[] = [];
  for (let dia = 1; dia <= DIAS; dia++) {
    if (dia === DIA_CONCENTRADO) {
      cantidades.push(MOVIMIENTOS_DIA_15);
    } else {
      // El resto se asigna a los últimos días no concentrados (el día 20 recibe el único extra).
      const posicionDesdeElFinal = DIAS - dia;
      cantidades.push(posicionDesdeElFinal < extra ? base + 1 : base);
    }
  }
  return cantidades;
}
