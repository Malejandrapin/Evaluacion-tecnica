/** Los 5 movimientos de ejemplo del enunciado (RETO-TECNICO.md 4.1), con sus valores originales. */
export type TipoMovimiento = 'CREDITO_APLICADO' | 'DEBITO_APLICADO' | 'REVERSADO';

export interface AnclaMovimiento {
  /** Día de noviembre de 2026. */
  readonly dia: number;
  /** Secuencia reservada NNNNNN (número). */
  readonly secuencia: number;
  readonly tipo: TipoMovimiento;
  readonly id: string;
  readonly fecha: string;
  readonly descripcion: string;
  readonly referencia: string;
  readonly naturaleza: 'CREDITO' | 'DEBITO';
  readonly valor: string;
  readonly moneda: 'COP';
  readonly estado: 'APLICADO' | 'REVERSADO';
  readonly saldoPosterior: string;
}

export const ANCLAS: readonly AnclaMovimiento[] = [
  {
    dia: 2,
    secuencia: 184,
    tipo: 'CREDITO_APLICADO',
    id: 'MV-20261102-000184',
    fecha: '2026-11-02T16:05:11-05:00',
    descripcion: 'RECAUDO PSE',
    referencia: 'RC-448120',
    naturaleza: 'CREDITO',
    valor: '1870000.00',
    moneda: 'COP',
    estado: 'APLICADO',
    saldoPosterior: '412655300.45',
  },
  {
    dia: 2,
    secuencia: 185,
    tipo: 'DEBITO_APLICADO',
    id: 'MV-20261102-000185',
    fecha: '2026-11-02T16:07:40-05:00',
    descripcion: 'PAGO PROVEEDOR',
    referencia: 'PG-000913',
    naturaleza: 'DEBITO',
    valor: '25400000.00',
    moneda: 'COP',
    estado: 'APLICADO',
    saldoPosterior: '387255300.45',
  },
  {
    dia: 2,
    secuencia: 186,
    tipo: 'REVERSADO',
    id: 'MV-20261102-000186',
    fecha: '2026-11-02T16:09:02-05:00',
    descripcion: 'RECAUDO OFICINA FACT 8812 <ORION & CIA>',
    referencia: 'RC-448131',
    naturaleza: 'CREDITO',
    valor: '350000.50',
    moneda: 'COP',
    estado: 'REVERSADO',
    saldoPosterior: '387255300.45',
  },
  {
    dia: 2,
    secuencia: 187,
    tipo: 'DEBITO_APLICADO',
    id: 'MV-20261102-000187',
    fecha: '2026-11-02T16:10:55-05:00',
    descripcion: 'COMISION RECAUDO PSE',
    referencia: 'CM-448120',
    naturaleza: 'DEBITO',
    valor: '3570.00',
    moneda: 'COP',
    estado: 'APLICADO',
    saldoPosterior: '387251730.45',
  },
  {
    dia: 15,
    secuencia: 2,
    tipo: 'DEBITO_APLICADO',
    id: 'MV-20261115-000002',
    fecha: '2026-11-15T00:41:20-05:00',
    descripcion: 'PAGO NOMINA',
    referencia: 'PG-001207',
    naturaleza: 'DEBITO',
    valor: '148320000.00',
    moneda: 'COP',
    estado: 'APLICADO',
    saldoPosterior: '301002118.90',
  },
];

/** Anclas de un día dado. */
export function anclasDelDia(dia: number): AnclaMovimiento[] {
  return ANCLAS.filter((a) => a.dia === dia);
}

/** Secuencias reservadas por anclas en un día. */
export function secuenciasReservadas(dia: number): Set<number> {
  return new Set(anclasDelDia(dia).map((a) => a.secuencia));
}
