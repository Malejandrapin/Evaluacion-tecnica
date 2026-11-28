/** Convierte centavos (bigint) a texto decimal con 2 decimales, sin usar Number. */
export function centavosATexto(centavos: bigint): string {
  const negativo = centavos < 0n;
  const abs = negativo ? -centavos : centavos;
  const enteros = abs / 100n;
  const decimales = (abs % 100n).toString().padStart(2, '0');
  return `${negativo ? '-' : ''}${enteros.toString()}.${decimales}`;
}

/** Convierte un texto decimal con exactamente 2 decimales a centavos (bigint). */
export function textoACentavos(texto: string): bigint {
  const m = /^(-?)(\d+)\.(\d{2})$/.exec(texto);
  if (!m) {
    throw new Error(`Monto decimal inválido: "${texto}"`);
  }
  const valor = BigInt(m[2]) * 100n + BigInt(m[3]);
  return m[1] === '-' ? -valor : valor;
}
