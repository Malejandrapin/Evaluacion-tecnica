import { esMontoDecimal, parseMontoDecimal } from '@app/features/movimientos/domain/monto-decimal';

describe('parseMontoDecimal', () => {
  it('devuelve el mismo texto cuando el formato es válido', () => {
    expect(parseMontoDecimal('350000.50')).toBe('350000.50');
    expect(parseMontoDecimal('0.00')).toBe('0.00');
  });

  it('acepta negativos (saldos)', () => {
    expect(parseMontoDecimal('-10.00')).toBe('-10.00');
  });

  it.each(['1e3', '12', '1,5', '', '350000.5', '1.234', ' 1.00', '1.00 ', '+1.00', '.50'])(
    'rechaza %j',
    (texto) => {
      expect(parseMontoDecimal(texto)).toBeNull();
      expect(esMontoDecimal(texto)).toBe(false);
    },
  );
});