import { centavosATexto, textoACentavos } from '@app/mock-api/generador/centavos';

describe('centavos', () => {
  it('centavosATexto formatea con 2 decimales', () => {
    expect(centavosATexto(35000050n)).toBe('350000.50');
    expect(centavosATexto(5n)).toBe('0.05');
    expect(centavosATexto(0n)).toBe('0.00');
    expect(centavosATexto(-1234n)).toBe('-12.34');
  });

  it('textoACentavos convierte a bigint', () => {
    expect(textoACentavos('350000.50')).toBe(35000050n);
    expect(textoACentavos('-12.34')).toBe(-1234n);
    expect(textoACentavos('0.05')).toBe(5n);
  });

  it('textoACentavos rechaza formatos inválidos', () => {
    expect(() => textoACentavos('12')).toThrow();
    expect(() => textoACentavos('1.5')).toThrow();
  });

  it('ida y vuelta conserva el valor', () => {
    for (const n of [0n, 1n, 99n, 100n, 10000000000n, -35000050n]) {
      expect(textoACentavos(centavosATexto(n))).toBe(n);
    }
  });
});
