import { enteroEntre, mulberry32, SEMILLA_MOVIMIENTOS } from '@app/mock-api/generador/prng';

function secuencia(semilla: number, n: number): number[] {
  const r = mulberry32(semilla);
  return Array.from({ length: n }, () => r());
}

describe('prng', () => {
  it('usa la semilla fija 20261120', () => {
    expect(SEMILLA_MOVIMIENTOS).toBe(20261120);
  });

  it('misma semilla produce la misma secuencia de 1.000 valores', () => {
    expect(secuencia(SEMILLA_MOVIMIENTOS, 1000)).toEqual(secuencia(SEMILLA_MOVIMIENTOS, 1000));
  });

  it('semillas distintas producen secuencias distintas', () => {
    expect(secuencia(1, 1000)).not.toEqual(secuencia(2, 1000));
  });

  it('los valores están en [0, 1)', () => {
    for (const v of secuencia(SEMILLA_MOVIMIENTOS, 1000)) {
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });

  it('enteroEntre respeta los límites inclusivos', () => {
    const r = mulberry32(7);
    const vistos = new Set<number>();
    for (let i = 0; i < 1000; i++) {
      const v = enteroEntre(r, 3, 6);
      expect(v).toBeGreaterThanOrEqual(3);
      expect(v).toBeLessThanOrEqual(6);
      vistos.add(v);
    }
    expect(vistos.size).toBe(4);
  });
});
