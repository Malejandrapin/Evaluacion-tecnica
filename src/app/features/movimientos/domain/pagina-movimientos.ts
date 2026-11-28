import type { Movimiento } from './movimiento';

export interface PaginaMovimientos {
  readonly cuentaId: string;
  readonly movimientos: readonly Movimiento[];
  readonly siguienteCursor: string | null;
  readonly totalAproximado: number;
  readonly consolidacionEnCurso: boolean;
}