declare const marcaMonto: unique symbol;

/** Monto como texto decimal con 2 decimales (p. ej. "350000.50"). Nunca se convierte a Number. */
export type MontoDecimal = string & { readonly [marcaMonto]: true };

const PATRON_MONTO = /^-?\d+\.\d{2}$/;

export function esMontoDecimal(texto: string): texto is MontoDecimal {
  return PATRON_MONTO.test(texto);
}

export function parseMontoDecimal(texto: string): MontoDecimal | null {
  return esMontoDecimal(texto) ? texto : null;
}