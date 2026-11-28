import { describe, expect, it } from 'vitest';
import { ErrorConsultaMovimientos } from '@app/features/movimientos/domain/errores-consulta';
import { MAX_DIAS_RANGO, normalizarConsulta } from '@app/features/movimientos/application/consulta';

const base = { cuentaId: 'CC-0001-4471' };

function esInvalida(parcial: Parameters<typeof normalizarConsulta>[0]): boolean {
  try {
    normalizarConsulta(parcial);
    return false;
  } catch (e) {
    return e instanceof ErrorConsultaMovimientos && e.detalle.tipo === 'PARAMETRO_INVALIDO';
  }
}

describe('normalizarConsulta', () => {
  it('aplica los valores por defecto', () => {
    expect(normalizarConsulta(base)).toEqual({
      cuentaId: 'CC-0001-4471',
      desde: '2026-11-01',
      hasta: '2026-11-20',
      texto: null,
      cursor: null,
      limite: 100,
    });
  });

  it('expone MAX_DIAS_RANGO = 31', () => {
    expect(MAX_DIAS_RANGO).toBe(31);
  });

  it('acepta limite 1 y 500', () => {
    expect(normalizarConsulta({ ...base, limite: 1 }).limite).toBe(1);
    expect(normalizarConsulta({ ...base, limite: 500 }).limite).toBe(500);
  });

  it('rechaza limite 0 y 501', () => {
    expect(esInvalida({ ...base, limite: 0 })).toBe(true);
    expect(esInvalida({ ...base, limite: 501 })).toBe(true);
  });

  it('acepta un rango de 31 días y rechaza uno de 32', () => {
    expect(esInvalida({ ...base, desde: '2026-11-01', hasta: '2026-12-02' })).toBe(false);
    expect(esInvalida({ ...base, desde: '2026-11-01', hasta: '2026-12-03' })).toBe(true);
  });

  it('rechaza texto de 1 o 2 caracteres y acepta 3', () => {
    expect(esInvalida({ ...base, texto: 'a' })).toBe(true);
    expect(esInvalida({ ...base, texto: 'ab' })).toBe(true);
    expect(normalizarConsulta({ ...base, texto: 'abc' }).texto).toBe('abc');
  });

  it('rechaza fechas inválidas y rango invertido', () => {
    expect(esInvalida({ ...base, desde: '2026-02-30' })).toBe(true);
    expect(esInvalida({ ...base, hasta: 'ayer' })).toBe(true);
    expect(esInvalida({ ...base, desde: '2026-11-10', hasta: '2026-11-01' })).toBe(true);
  });
});
