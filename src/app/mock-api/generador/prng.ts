/** Semilla fija del generador de movimientos (R2.8). */
export const SEMILLA_MOVIMIENTOS = 20261120;

/** PRNG mulberry32: devuelve una función que produce valores en [0, 1). */
export function mulberry32(semilla: number): () => number {
  let estado = semilla >>> 0;
  return () => {
    estado = (estado + 0x6d2b79f5) >>> 0;
    let t = estado;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Entero uniforme en [min, max], ambos incluidos. */
export function enteroEntre(rand: () => number, min: number, max: number): number {
  return min + Math.floor(rand() * (max - min + 1));
}
