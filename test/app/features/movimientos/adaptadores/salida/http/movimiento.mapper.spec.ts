import { describe, expect, it } from 'vitest';
import { ErrorConsultaMovimientos } from '@app/features/movimientos/domain/errores-consulta';
import { mapearPagina } from '@app/features/movimientos/adaptadores/salida/http/movimiento.mapper';

function mov(over: Record<string, unknown> = {}) {
  return {
    id: 'M1',
    fecha: '2026-11-15T10:00:00-05:00',
    descripcion: 'Pago',
    referencia: 'REF1',
    naturaleza: 'CREDITO',
    valor: '350000.50',
    moneda: 'COP',
    estado: 'APLICADO',
    saldoPosterior: '1000000.00',
    ...over,
  };
}
function pagina(movs: unknown[], over: Record<string, unknown> = {}) {
  return {
    cuentaId: 'CC-0001-4471',
    movimientos: movs,
    siguienteCursor: null,
    totalAproximado: 1,
    consolidacionEnCurso: false,
    ...over,
  };
}
function tipoError(fn: () => unknown): string | undefined {
  try {
    fn();
  } catch (e) {
    return (e as ErrorConsultaMovimientos).detalle.tipo;
  }
  return undefined;
}

describe('mapearPagina', () => {
  it('conserva los montos como strings idénticos', () => {
    const p = mapearPagina(pagina([mov()]));
    expect(p.movimientos[0].valor).toBe('350000.50');
    expect(p.movimientos[0].saldoPosterior).toBe('1000000.00');
  });

  it('siguienteCursor es string o null, nunca undefined', () => {
    expect(mapearPagina(pagina([], { siguienteCursor: 'abc' })).siguienteCursor).toBe('abc');
    expect(mapearPagina(pagina([])).siguienteCursor).toBeNull();
    expect(tipoError(() => mapearPagina(pagina([], { siguienteCursor: undefined })))).toBe(
      'RESPUESTA_INVALIDA',
    );
  });

  it.each([
    ['naturaleza OTRA', mov({ naturaleza: 'OTRA' })],
    ['estado fuera de conjunto', mov({ estado: 'X' })],
    ['valor 12.5', mov({ valor: '12.5' })],
    ['saldo numérico', mov({ saldoPosterior: 12.5 })],
    ['campo faltante', mov({ id: undefined })],
  ])('rechaza %s con RESPUESTA_INVALIDA', (_n, m) => {
    expect(tipoError(() => mapearPagina(pagina([m])))).toBe('RESPUESTA_INVALIDA');
  });

  it('rechaza cuerpos que no son objeto', () => {
    expect(tipoError(() => mapearPagina(null))).toBe('RESPUESTA_INVALIDA');
    expect(tipoError(() => mapearPagina(pagina('x' as unknown as unknown[])))).toBe(
      'RESPUESTA_INVALIDA',
    );
  });
});
