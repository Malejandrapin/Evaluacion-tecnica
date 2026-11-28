import type { MontoDecimal } from '../../app/features/movimientos/domain/monto-decimal';
import type { Movimiento } from '../../app/features/movimientos/domain/movimiento';
import type { PaginaMovimientos } from '../../app/features/movimientos/domain/pagina-movimientos';

/** Los 5 movimientos del enunciado (RETO-TECNICO.md 4.1), valores originales. */
export const MOVIMIENTOS_EJEMPLO: readonly Movimiento[] = [
  {
    id: 'MV-20261102-000184',
    fecha: '2026-11-02T16:05:11-05:00',
    descripcion: 'RECAUDO PSE',
    referencia: 'RC-448120',
    naturaleza: 'CREDITO',
    valor: '1870000.00' as MontoDecimal,
    moneda: 'COP',
    estado: 'APLICADO',
    saldoPosterior: '412655300.45' as MontoDecimal,
  },
  {
    id: 'MV-20261102-000185',
    fecha: '2026-11-02T16:07:40-05:00',
    descripcion: 'PAGO PROVEEDOR',
    referencia: 'PG-000913',
    naturaleza: 'DEBITO',
    valor: '25400000.00' as MontoDecimal,
    moneda: 'COP',
    estado: 'APLICADO',
    saldoPosterior: '387255300.45' as MontoDecimal,
  },
  {
    id: 'MV-20261102-000186',
    fecha: '2026-11-02T16:09:02-05:00',
    descripcion: 'RECAUDO OFICINA FACT 8812 <ORION & CIA>',
    referencia: 'RC-448131',
    naturaleza: 'CREDITO',
    valor: '350000.50' as MontoDecimal,
    moneda: 'COP',
    estado: 'REVERSADO',
    saldoPosterior: '387255300.45' as MontoDecimal,
  },
  {
    id: 'MV-20261102-000187',
    fecha: '2026-11-02T16:10:55-05:00',
    descripcion: 'COMISION RECAUDO PSE',
    referencia: 'CM-448120',
    naturaleza: 'DEBITO',
    valor: '3570.00' as MontoDecimal,
    moneda: 'COP',
    estado: 'APLICADO',
    saldoPosterior: '387251730.45' as MontoDecimal,
  },
  {
    id: 'MV-20261115-000002',
    fecha: '2026-11-15T00:41:20-05:00',
    descripcion: 'PAGO NOMINA',
    referencia: 'PG-001207',
    naturaleza: 'DEBITO',
    valor: '148320000.00' as MontoDecimal,
    moneda: 'COP',
    estado: 'APLICADO',
    saldoPosterior: '301002118.90' as MontoDecimal,
  },
];

export function crearMovimiento(sobrescribir: Partial<Movimiento> = {}): Movimiento {
  return {
    id: 'MV-20261101-000001',
    fecha: '2026-11-01T10:00:00-05:00',
    descripcion: 'MOVIMIENTO DE PRUEBA',
    referencia: 'RF-000001',
    naturaleza: 'CREDITO',
    valor: '1000.00' as MontoDecimal,
    moneda: 'COP',
    estado: 'APLICADO',
    saldoPosterior: '1000.00' as MontoDecimal,
    ...sobrescribir,
  };
}

export function crearPagina(sobrescribir: Partial<PaginaMovimientos> = {}): PaginaMovimientos {
  return {
    cuentaId: 'CTA-001',
    movimientos: MOVIMIENTOS_EJEMPLO,
    siguienteCursor: null,
    totalAproximado: MOVIMIENTOS_EJEMPLO.length,
    consolidacionEnCurso: false,
    ...sobrescribir,
  };
}

/** Genera `cantidad` movimientos con IDs únicos MV-20261101-NNNNNN. */
export function crearMovimientos(cantidad: number): Movimiento[] {
  return Array.from({ length: cantidad }, (_, i) => {
    const n = String(i + 1).padStart(6, '0');
    return crearMovimiento({
      id: `MV-20261101-${n}`,
      referencia: `RF-${n}`,
      valor: `${(i + 1) * 100}.00` as MontoDecimal,
    });
  });
}
