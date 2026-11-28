import { describe, expect, it } from 'vitest';
import { formatearMonto } from '@app/shared/format/formatear-monto';

describe('formatearMonto', () => {
  it.each([
    ['1870000.00', 'COP 1.870.000,00'],
    ['350000.50', 'COP 350.000,50'],
    ['3570.00', 'COP 3.570,00'],
    ['0.00', 'COP 0,00'],
    ['-1234.56', 'COP -1.234,56'],
    ['999.99', 'COP 999,99'],
    ['12345678901234567890.12', 'COP 12.345.678.901.234.567.890,12'],
  ])('%s -> %s', (entrada, esperado) => {
    expect(formatearMonto(entrada)).toBe(esperado);
  });
});
