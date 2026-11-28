import type { MontoDecimal } from './monto-decimal';

export type Naturaleza = 'CREDITO' | 'DEBITO';
export type EstadoMovimiento = 'APLICADO' | 'REVERSADO';

export interface Movimiento {
  readonly id: string;
  /** ISO 8601 con zona, tal como llega. */
  readonly fecha: string;
  /** Texto NO confiable. */
  readonly descripcion: string;
  readonly referencia: string;
  readonly naturaleza: Naturaleza;
  /** Siempre positivo. */
  readonly valor: MontoDecimal;
  readonly moneda: 'COP';
  readonly estado: EstadoMovimiento;
  readonly saldoPosterior: MontoDecimal;
}